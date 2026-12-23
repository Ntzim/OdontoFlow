"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { attemptLogin, destroySession, createSession, hashPassword, getCurrentUser, setupAllowed } from "@/server/auth";
import { formObject, formValues, zodFieldErrors, type ActionState } from "@/lib/action";
import { DEFAULT_MESSAGE_TEMPLATES, COMMON_PROCEDURES } from "@/lib/defaults";
import { safeNext } from "@/lib/request";
import { passwordRule, UF } from "@/lib/validation";
import { TERMS_VERSION } from "@/lib/terms";
import { findInvite, INVITE_PROBLEM } from "@/server/platform";

const loginSchema = z.object({
  email: z.string({ error: "Informe o e-mail." }).email("E-mail inválido."),
  password: z.string({ error: "Informe a senha." }).min(1, "Informe a senha."),
});

export async function loginAction(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(formObject(form));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const result = await attemptLogin(parsed.data.email, parsed.data.password);
  if (!result.ok) return { error: result.error, values: formValues(form) };
  const next = String(form.get("next") ?? "");
  redirect(safeNext(next));
}

export async function logoutAction() {
  const user = await getCurrentUser();
  if (user) {
    await db.auditLog.create({
      data: { clinicId: user.clinicId, userId: user.id, action: "auth.logout", entity: "User", entityId: user.id },
    });
  }
  await destroySession();
  redirect("/login");
}

const accountSchema = z
  .object({
    clinicName: z.string({ error: "Informe o nome do consultório." }).min(2, "Nome muito curto."),
    fullName: z.string({ error: "Informe seu nome completo." }).min(5, "Informe o nome completo."),
    displayName: z.string({ error: "Informe o nome de exibição." }).min(2),
    cro: z.string({ error: "Informe o número do CRO." }).regex(/^\d{3,7}$/, "Só os números do CRO."),
    croUf: z.enum(UF, { error: "UF inválida." }),
    email: z.string({ error: "Informe o e-mail." }).email("E-mail inválido."),
    password: passwordRule,
    confirm: z.string({ error: "Repita a senha." }),
    seedProcedures: z.string().optional(),
    terms: z.literal("1", { error: "Para continuar, leia e aceite os termos de uso e a política de privacidade." }),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "As senhas não conferem." });

type Account = z.infer<typeof accountSchema>;
type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/** Cria o consultório com a responsável, o CRO dela e os modelos iniciais. Tudo na transação de quem chama. */
async function createClinicAccount(tx: Tx, d: Account, passwordHash: string, action: string) {
  const clinic = await tx.clinic.create({ data: { name: d.clinicName, termsVersion: TERMS_VERSION, termsAcceptedAt: new Date() } });
  const user = await tx.user.create({
    data: { clinicId: clinic.id, name: d.displayName, email: d.email.toLowerCase(), passwordHash, role: "OWNER" },
  });
  await tx.professional.create({
    data: { clinicId: clinic.id, userId: user.id, fullName: d.fullName, displayName: d.displayName, cro: d.cro, croUf: d.croUf, email: d.email.toLowerCase() },
  });
  await tx.messageTemplate.createMany({ data: DEFAULT_MESSAGE_TEMPLATES.map((t) => ({ ...t, clinicId: clinic.id })) });
  if (d.seedProcedures) {
    await tx.procedure.createMany({ data: COMMON_PROCEDURES.map((p) => ({ ...p, clinicId: clinic.id, defaultPrice: 0 })) });
  }
  await tx.auditLog.create({
    data: { clinicId: clinic.id, userId: user.id, action, entity: "Clinic", entityId: clinic.id, after: { termsVersion: TERMS_VERSION } },
  });
  return { clinic, user };
}

export async function setupAction(_: ActionState, form: FormData): Promise<ActionState> {
  if (!setupAllowed(form.get("codigo"))) return { error: "Código de instalação inválido.", values: formValues(form) };
  if ((await db.user.count()) > 0) return { error: "O sistema já foi configurado. Entre com sua conta." };
  const parsed = accountSchema.safeParse(formObject(form));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const passwordHash = await hashPassword(parsed.data.password);

  const user = await db
    .$transaction(async (tx) => {
      // Trava até o fim da transação: dois envios simultâneos não criam duas contas
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(171037)`;
      if ((await tx.user.count()) > 0) throw new Error("ALREADY_SETUP");
      return (await createClinicAccount(tx, parsed.data, passwordHash, "setup.create_account")).user;
    })
    .catch((e: Error) => {
      if (e.message === "ALREADY_SETUP") return null;
      throw e;
    });

  if (!user) return { error: "O sistema já foi configurado. Entre com sua conta." };
  await createSession(user.id);
  redirect("/?boas-vindas=1");
}

/** Consultório novo por convite: cada um com pacientes, agenda e financeiro separados. */
export async function signupAction(_: ActionState, form: FormData): Promise<ActionState> {
  const code = form.get("convite");
  const found = await findInvite(code);
  if ("problem" in found) return { error: INVITE_PROBLEM[found.problem!], values: formValues(form) };
  const parsed = accountSchema.safeParse(formObject(form));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const email = parsed.data.email.toLowerCase();
  // O e-mail entra em qualquer consultório pela mesma tela de login: tem de ser único no sistema
  if (await db.user.findUnique({ where: { email } })) return { fieldErrors: { email: "Este e-mail já tem conta. Use outro, ou entre com ele na tela de login." }, values: formValues(form) };
  const passwordHash = await hashPassword(parsed.data.password);

  const user = await db
    .$transaction(async (tx) => {
      // Marca o convite como usado antes de tudo: dois envios ao mesmo tempo não abrem dois consultórios
      const { count } = await tx.clinicInvite.updateMany({
        where: { id: found.invite.id, usedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (count !== 1) throw new Error("INVITE_TAKEN");
      const { clinic, user } = await createClinicAccount(tx, parsed.data, passwordHash, "signup.create_clinic");
      await tx.clinicInvite.update({ where: { id: found.invite.id }, data: { clinicId: clinic.id } });
      return user;
    })
    .catch((e: Error & { code?: string }) => {
      if (e.message === "INVITE_TAKEN") return "usado" as const;
      if (e.code === "P2002") return "email" as const;
      throw e;
    });

  if (user === "usado") return { error: INVITE_PROBLEM.usado, values: formValues(form) };
  if (user === "email") return { fieldErrors: { email: "Este e-mail já tem conta. Use outro, ou entre com ele na tela de login." }, values: formValues(form) };
  await createSession(user.id);
  redirect("/?boas-vindas=1");
}
