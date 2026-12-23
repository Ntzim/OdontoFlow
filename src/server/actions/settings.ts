"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { requireUser, hashPassword, verifyPassword, SESSION_COOKIE } from "@/server/auth";
import { audit } from "@/server/audit";
import { sniffFile } from "@/lib/files";
import { saveFile } from "@/server/storage";
import { formObject, formValues, zodFieldErrors, type ActionState } from "@/lib/action";
import { optionalCep, optionalEmail, optionalPhone, optionalText, passwordRule, UF } from "@/lib/validation";
import { WEEKDAYS } from "@/lib/hours";

// Só PNG e JPG: são os formatos que o gerador de PDF aceita.
const IMAGE_MIME = new Set(["image/png", "image/jpeg"]);
const MAX_IMAGE = 5 * 1024 * 1024;

async function storeImage(clinicId: string, userId: string, file: File, kind: "LOGO" | "SIGNATURE") {
  if (file.size > MAX_IMAGE) throw new Error("A imagem deve ter no máximo 5 MB.");
  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniffFile(buf);
  if (!type || !IMAGE_MIME.has(type.mime)) throw new Error("Envie uma imagem PNG ou JPG.");
  const saved = await saveFile(clinicId, buf, type.ext);
  return db.storedFile.create({
    data: { clinicId, kind, originalName: file.name.slice(0, 200), mimeType: type.mime, size: saved.size, storageKey: saved.storageKey, sha256: saved.sha256, uploadedById: userId },
  });
}

// ─── Dados profissionais ──────────────────────────────────────────────────

const professionalSchema = z.object({
  fullName: z.string({ error: "Informe o nome completo." }).min(5, "Informe o nome completo."),
  displayName: z.string({ error: "Informe o nome de exibição." }).min(2),
  title: z.string({ error: "Informe o título." }).min(3),
  cro: z.string({ error: "Informe o CRO." }).regex(/^\d{3,7}$/, "Só os números do CRO."),
  croUf: z.enum(UF, { error: "UF inválida." }),
  specialties: optionalText(400),
  phone: optionalPhone,
  whatsapp: optionalPhone,
  email: optionalEmail,
  serviceInfo: optionalText(1000),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida.").optional(),
});

export async function saveProfessionalAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("settings.write");
  const parsed = professionalSchema.safeParse(formObject(form));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: formValues(form), error: "Confira os campos destacados." };
  const d = parsed.data;

  const hours: Record<string, { active: boolean; start: string; end: string; breakStart?: string; breakEnd?: string }> = {};
  for (const w of WEEKDAYS) {
    const active = form.get(`h_${w.key}_active`) === "on";
    const start = String(form.get(`h_${w.key}_start`) || "08:00");
    const end = String(form.get(`h_${w.key}_end`) || "18:00");
    const breakStart = String(form.get(`h_${w.key}_bstart`) || "");
    const breakEnd = String(form.get(`h_${w.key}_bend`) || "");
    if (active && start >= end) return { error: `Em ${w.label}, o fim do expediente precisa ser depois do início.`, values: formValues(form) };
    hours[w.key] = { active, start, end, ...(breakStart && breakEnd ? { breakStart, breakEnd } : {}) };
  }

  // Só o cadastro da própria pessoa: uma segunda responsável cria o dela, sem mexer no de outra dentista
  const current = user.professionalId ? await db.professional.findFirst({ where: { id: user.professionalId, clinicId: user.clinicId } }) : null;
  const data = {
    fullName: d.fullName,
    displayName: d.displayName,
    title: d.title,
    cro: d.cro,
    croUf: d.croUf,
    specialties: (d.specialties ?? "").split(/[,;\n]/).map((s) => s.trim()).filter(Boolean),
    phone: d.phone ?? null,
    whatsapp: d.whatsapp ?? null,
    email: d.email?.toLowerCase() ?? null,
    serviceInfo: d.serviceInfo ?? null,
    brandColor: d.brandColor ?? "#3B87AE",
    workingHours: hours,
  } as Record<string, unknown>;

  try {
    const logo = form.get("logo");
    if (logo instanceof File && logo.size > 0) data.logoFileId = (await storeImage(user.clinicId, user.id, logo, "LOGO")).id;
    const signature = form.get("signature");
    if (signature instanceof File && signature.size > 0) data.signatureFileId = (await storeImage(user.clinicId, user.id, signature, "SIGNATURE")).id;
  } catch (e) {
    return { error: (e as Error).message, values: formValues(form) };
  }
  if (form.get("removeLogo") === "1") data.logoFileId = null;
  if (form.get("removeSignature") === "1") data.signatureFileId = null;

  const saved = current
    ? await db.professional.update({ where: { id: current.id }, data })
    : await db.professional.create({ data: { ...(data as object), clinicId: user.clinicId, userId: user.id } as never });
  await audit(user, current ? "professional.update" : "professional.create", "Professional", saved.id, { before: current, after: saved });
  revalidatePath("/", "layout");
  return { ok: true, message: "Dados profissionais salvos." };
}

export async function saveClinicNameAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("settings.write");
  const name = String(form.get("clinicName") ?? "").trim();
  if (name.length < 2) return { fieldErrors: { clinicName: "Informe o nome do consultório." } };
  const before = await db.clinic.findUnique({ where: { id: user.clinicId }, select: { name: true } });
  await db.clinic.update({ where: { id: user.clinicId }, data: { name } });
  await audit(user, "clinic.update", "Clinic", user.clinicId, { before, after: { name } });
  revalidatePath("/configuracoes");
  return { ok: true, message: "Nome do consultório salvo." };
}

// ─── Endereços de atendimento ─────────────────────────────────────────────

const locationSchema = z.object({
  id: z.string().optional(),
  name: z.string({ error: "Dê um nome ao local." }).min(2, "Dê um nome ao local."),
  street: z.string({ error: "Informe a rua." }).min(2, "Informe a rua."),
  number: optionalText(20),
  complement: optionalText(120),
  district: optionalText(80),
  city: z.string({ error: "Informe a cidade." }).min(2, "Informe a cidade."),
  state: z.enum(UF, { error: "UF inválida." }),
  zip: optionalCep,
  phone: optionalPhone,
  isDefault: z.string().optional(),
});

export async function saveLocationAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("settings.write");
  const parsed = locationSchema.safeParse(formObject(form));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const { id, isDefault, ...d } = parsed.data;
  const data = { ...d, number: d.number ?? null, complement: d.complement ?? null, district: d.district ?? null, zip: d.zip ?? null, phone: d.phone ?? null };

  const result = await db.$transaction(async (tx) => {
    const count = await tx.location.count({ where: { clinicId: user.clinicId } });
    const makeDefault = !!isDefault || count === 0;
    if (makeDefault) await tx.location.updateMany({ where: { clinicId: user.clinicId }, data: { isDefault: false } });
    if (id) {
      const before = await tx.location.findFirst({ where: { id, clinicId: user.clinicId } });
      if (!before) return null;
      const after = await tx.location.update({ where: { id }, data: { ...data, ...(makeDefault ? { isDefault: true } : {}) } });
      await audit(user, "location.update", "Location", id, { before, after }, tx);
      return after;
    }
    const after = await tx.location.create({ data: { ...data, clinicId: user.clinicId, isDefault: makeDefault } });
    await audit(user, "location.create", "Location", after.id, { after }, tx);
    return after;
  });
  if (!result) return { error: "Local não encontrado." };
  revalidatePath("/configuracoes/locais");
  return { ok: true, message: id ? "Local atualizado." : "Local adicionado." };
}

export async function toggleLocationAction(form: FormData) {
  const user = await requireUser("settings.write");
  const id = String(form.get("id"));
  const loc = await db.location.findFirst({ where: { id, clinicId: user.clinicId } });
  if (!loc) return;
  await db.location.update({ where: { id }, data: { active: !loc.active, ...(loc.active ? { isDefault: false } : {}) } });
  await audit(user, loc.active ? "location.deactivate" : "location.activate", "Location", id);
  revalidatePath("/configuracoes/locais");
}

// ─── Procedimentos ────────────────────────────────────────────────────────

const procedureSchema = z.object({
  id: z.string().optional(),
  name: z.string({ error: "Informe o nome." }).min(2, "Informe o nome."),
  category: optionalText(80),
  code: optionalText(30),
  defaultPrice: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v.replace(/\./g, "").replace(",", ".")) : 0))
    .refine((n) => Number.isFinite(n) && n >= 0, "Valor inválido."),
  durationMin: z.coerce.number({ error: "Duração inválida." }).int().min(5, "Mínimo de 5 minutos.").max(600, "Máximo de 10 horas."),
});

export async function saveProcedureAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("settings.write");
  const parsed = procedureSchema.safeParse(formObject(form));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const { id, ...d } = parsed.data;
  const data = { ...d, category: d.category ?? null, code: d.code ?? null };
  if (id) {
    const before = await db.procedure.findFirst({ where: { id, clinicId: user.clinicId } });
    if (!before) return { error: "Procedimento não encontrado." };
    const after = await db.procedure.update({ where: { id }, data });
    await audit(user, "procedure.update", "Procedure", id, { before, after });
  } else {
    const after = await db.procedure.create({ data: { ...data, clinicId: user.clinicId } });
    await audit(user, "procedure.create", "Procedure", after.id, { after });
  }
  revalidatePath("/configuracoes/procedimentos");
  return { ok: true, message: id ? "Procedimento atualizado." : "Procedimento adicionado." };
}

export async function toggleProcedureAction(form: FormData) {
  const user = await requireUser("settings.write");
  const id = String(form.get("id"));
  const p = await db.procedure.findFirst({ where: { id, clinicId: user.clinicId } });
  if (!p) return;
  await db.procedure.update({ where: { id }, data: { active: !p.active } });
  await audit(user, p.active ? "procedure.deactivate" : "procedure.activate", "Procedure", id);
  revalidatePath("/configuracoes/procedimentos");
}

// ─── Usuários ─────────────────────────────────────────────────────────────

const croFields = {
  cro: z.string().regex(/^\d{3,7}$/, "Só os números do CRO.").optional(),
  croUf: z.enum(UF, { error: "UF inválida." }).optional(),
};

const newUserSchema = z
  .object({
    name: z.string({ error: "Informe o nome." }).min(2, "Informe o nome."),
    email: z.string({ error: "Informe o e-mail." }).email("E-mail inválido."),
    role: z.enum(["OWNER", "DENTIST", "ASSISTANT", "RECEPTION"], { error: "Escolha a função." }),
    password: passwordRule,
    ...croFields,
  })
  // Dentista sem CRO emitiria documentos sem identificação: o CRO vem junto com a conta
  .refine((d) => d.role !== "DENTIST" || d.cro, { path: ["cro"], message: "Informe o CRO da dentista." })
  .refine((d) => !d.cro || d.croUf, { path: ["croUf"], message: "Informe a UF do CRO." });

/** Cadastro profissional (nome e CRO) que vai nos documentos que a pessoa emitir. */
function professionalData(name: string, email: string, cro: string, croUf: string) {
  return { fullName: name, displayName: name, cro, croUf, email };
}

export async function createUserAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("users.manage");
  const parsed = newUserSchema.safeParse(formObject(form));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const d = parsed.data;
  const email = d.email.toLowerCase();
  if (await db.user.findUnique({ where: { email } })) return { fieldErrors: { email: "Já existe um usuário com este e-mail." }, values: formValues(form) };
  const withCro = (d.role === "DENTIST" || d.role === "OWNER") && d.cro && d.croUf;
  const passwordHash = await hashPassword(d.password);
  await db.$transaction(async (tx) => {
    const created = await tx.user.create({ data: { clinicId: user.clinicId, name: d.name, email, role: d.role, passwordHash } });
    if (withCro) {
      const prof = await tx.professional.create({ data: { ...professionalData(d.name, email, d.cro!, d.croUf!), clinicId: user.clinicId, userId: created.id } });
      await audit(user, "professional.create", "Professional", prof.id, { after: prof }, tx);
    }
    await audit(user, "user.create", "User", created.id, { after: { name: d.name, email, role: d.role } }, tx);
  });
  revalidatePath("/configuracoes/usuarios");
  return { ok: true, message: `Usuário ${d.name} criado. Passe a senha inicial pessoalmente.` };
}

const croSchema = z.object({ id: z.string(), cro: z.string({ error: "Informe o CRO." }).regex(/^\d{3,7}$/, "Só os números do CRO."), croUf: z.enum(UF, { error: "UF inválida." }) });

/** Responsável cadastra o CRO de uma dentista que ainda não tem. Quem já tem não é alterado por aqui. */
export async function setUserCroAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("users.manage");
  const parsed = croSchema.safeParse(formObject(form));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const d = parsed.data;
  const target = await db.user.findFirst({ where: { id: d.id, clinicId: user.clinicId }, include: { professional: { select: { id: true } } } });
  if (!target) return { error: "Usuário não encontrado." };
  if (target.professional) return { error: "Esta pessoa já tem CRO cadastrado." };
  const prof = await db.professional.create({ data: { ...professionalData(target.name, target.email, d.cro, d.croUf), clinicId: user.clinicId, userId: target.id } });
  await audit(user, "professional.create", "Professional", prof.id, { after: prof });
  revalidatePath("/configuracoes/usuarios");
  return { ok: true, message: `CRO de ${target.name} cadastrado.` };
}

export async function updateUserAction(form: FormData) {
  const user = await requireUser("users.manage");
  const id = String(form.get("id"));
  const target = await db.user.findFirst({ where: { id, clinicId: user.clinicId } });
  if (!target || target.id === user.id) return; // não altera a própria conta por aqui
  const role = form.get("role");
  const toggle = form.get("toggle") === "1";
  const data: { role?: "OWNER" | "DENTIST" | "ASSISTANT" | "RECEPTION"; active?: boolean } = {};
  if (role && ["OWNER", "DENTIST", "ASSISTANT", "RECEPTION"].includes(String(role))) data.role = role as never;
  if (toggle) data.active = !target.active;
  await db.user.update({ where: { id }, data });
  if (data.active === false) await db.session.deleteMany({ where: { userId: id } });
  await audit(user, "user.update", "User", id, { before: { role: target.role, active: target.active }, after: data });
  revalidatePath("/configuracoes/usuarios");
}

// ─── Senha e sessões ──────────────────────────────────────────────────────

const changePasswordSchema = z
  .object({
    current: z.string({ error: "Informe a senha atual." }),
    password: passwordRule,
    confirm: z.string({ error: "Repita a nova senha." }),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "As senhas não conferem." });

export async function changePasswordAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = changePasswordSchema.safeParse(formObject(form));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const record = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await verifyPassword(record.passwordHash, parsed.data.current))) return { fieldErrors: { current: "Senha atual incorreta." } };
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(parsed.data.password) } });
  // Encerra as outras sessões: quem tinha a senha antiga perde o acesso
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  const currentId = createHash("sha256").update(token).digest("hex");
  await db.session.deleteMany({ where: { userId: user.id, id: { not: currentId } } });
  await audit(user, "auth.change_password", "User", user.id);
  return { ok: true, message: "Senha alterada. As outras sessões foram encerradas." };
}

export async function revokeSessionAction(form: FormData) {
  const user = await requireUser();
  const id = String(form.get("id"));
  await db.session.deleteMany({ where: { id, userId: user.id } });
  await audit(user, "auth.revoke_session", "Session", null);
  revalidatePath("/configuracoes/seguranca");
}

// ─── Primeiros passos ─────────────────────────────────────────────────────

/** Fecha a lista de primeiros passos do painel. Guarda junto às configurações do consultório. */
export async function hideOnboardingAction() {
  const user = await requireUser("settings.write");
  const clinic = await db.clinic.findUniqueOrThrow({ where: { id: user.clinicId }, select: { settings: true } });
  const settings = { ...((clinic.settings as Record<string, unknown> | null) ?? {}), onboardingHidden: true };
  await db.clinic.update({ where: { id: user.clinicId }, data: { settings } });
  await audit(user, "clinic.update", "Clinic", user.clinicId, { after: { onboardingHidden: true } });
  revalidatePath("/");
}
