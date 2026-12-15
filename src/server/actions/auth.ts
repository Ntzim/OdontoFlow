"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { attemptLogin, destroySession, createSession, hashPassword, getCurrentUser, setupAllowed } from "@/server/auth";
import { formObject, formValues, zodFieldErrors, type ActionState } from "@/lib/action";
import { DEFAULT_MESSAGE_TEMPLATES, COMMON_PROCEDURES } from "@/lib/defaults";
import { safeNext } from "@/lib/request";
import { passwordRule } from "@/lib/validation";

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

const setupSchema = z
  .object({
    clinicName: z.string({ error: "Informe o nome do consultório." }).min(2, "Nome muito curto."),
    fullName: z.string({ error: "Informe seu nome completo." }).min(5, "Informe o nome completo."),
    displayName: z.string({ error: "Informe o nome de exibição." }).min(2),
    cro: z.string({ error: "Informe o número do CRO." }).regex(/^\d{3,7}$/, "Só os números do CRO."),
    croUf: z.string({ error: "Informe a UF." }).length(2, "UF com 2 letras."),
    email: z.string({ error: "Informe o e-mail." }).email("E-mail inválido."),
    password: passwordRule,
    confirm: z.string({ error: "Repita a senha." }),
    seedProcedures: z.string().optional(),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "As senhas não conferem." });

export async function setupAction(_: ActionState, form: FormData): Promise<ActionState> {
  if (!setupAllowed(form.get("codigo"))) return { error: "Código de instalação inválido.", values: formValues(form) };
  if ((await db.user.count()) > 0) return { error: "O sistema já foi configurado. Entre com sua conta." };
  const parsed = setupSchema.safeParse(formObject(form));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const d = parsed.data;
  const passwordHash = await hashPassword(d.password);

  const user = await db.$transaction(async (tx) => {
    // Trava até o fim da transação: dois envios simultâneos não criam duas contas
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(171037)`;
    if ((await tx.user.count()) > 0) throw new Error("ALREADY_SETUP");
    const clinic = await tx.clinic.create({ data: { name: d.clinicName } });
    const user = await tx.user.create({
      data: { clinicId: clinic.id, name: d.displayName, email: d.email.toLowerCase(), passwordHash, role: "OWNER" },
    });
    await tx.professional.create({
      data: {
        clinicId: clinic.id,
        userId: user.id,
        fullName: d.fullName,
        displayName: d.displayName,
        cro: d.cro,
        croUf: d.croUf.toUpperCase(),
        email: d.email.toLowerCase(),
      },
    });
    await tx.messageTemplate.createMany({
      data: DEFAULT_MESSAGE_TEMPLATES.map((t) => ({ ...t, clinicId: clinic.id })),
    });
    if (d.seedProcedures) {
      await tx.procedure.createMany({
        data: COMMON_PROCEDURES.map((p) => ({ ...p, clinicId: clinic.id, defaultPrice: 0 })),
      });
    }
    await tx.auditLog.create({
      data: { clinicId: clinic.id, userId: user.id, action: "setup.create_account", entity: "Clinic", entityId: clinic.id },
    });
    return user;
  }).catch((e: Error) => {
    if (e.message === "ALREADY_SETUP") return null;
    throw e;
  });

  if (!user) return { error: "O sistema já foi configurado. Entre com sua conta." };
  await createSession(user.id);
  redirect("/configuracoes?boas-vindas=1");
}
