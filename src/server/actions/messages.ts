"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/server/auth";
import { audit } from "@/server/audit";
import { formValues, zodFieldErrors, type ActionState } from "@/lib/action";
import { CHANNELS, unknownMarkers } from "@/lib/messages";

const templateSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(3, { error: "Informe o nome." }).max(80),
  body: z.string().trim().min(10, { error: "Escreva a mensagem." }).max(1500, { error: "Máximo de 1500 caracteres." }),
});

export async function saveMessageTemplateAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("settings.write");
  const values = formValues(form);
  const parsed = templateSchema.safeParse({ id: form.get("id"), name: form.get("name") ?? "", body: form.get("body") ?? "" });
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error), values };
  const bad = unknownMarkers(parsed.data.body);
  if (bad.length) return { error: "Há marcadores que o sistema não reconhece.", fieldErrors: { body: `Não reconhecido: ${bad.map((b) => `{{${b}}}`).join(", ")}` }, values };
  const t = await db.messageTemplate.findFirst({ where: { id: parsed.data.id, clinicId: user.clinicId } });
  if (!t) return { error: "Modelo não encontrado.", values };
  const data = { name: parsed.data.name, body: parsed.data.body, active: form.get("active") === "on" };
  await db.$transaction(async (tx) => {
    await tx.messageTemplate.update({ where: { id: t.id }, data });
    await audit(user, "message.template", "MessageTemplate", t.id, { before: { name: t.name, body: t.body, active: t.active }, after: data }, tx);
  });
  revalidatePath("/configuracoes/mensagens");
  return { ok: true, message: "Modelo salvo." };
}

const contactSchema = z.object({
  patientId: z.string(),
  channel: z.enum(CHANNELS.map((c) => c.key) as [string, ...string[]], { error: "Escolha o canal." }),
  direction: z.enum(["OUT", "IN"]),
  body: z.string().trim().min(3, { error: "Descreva o contato." }).max(2000),
});

export async function logContactAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("patients.write");
  const values = formValues(form);
  const parsed = contactSchema.safeParse({ patientId: form.get("patientId"), channel: form.get("channel"), direction: form.get("direction"), body: form.get("body") ?? "" });
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error), values };
  const p = await db.patient.findFirst({ where: { id: parsed.data.patientId, clinicId: user.clinicId }, select: { id: true } });
  if (!p) return { error: "Paciente não encontrado.", values };
  await db.$transaction(async (tx) => {
    const c = await tx.communication.create({ data: { ...parsed.data, patientId: p.id, clinicId: user.clinicId, createdById: user.id } });
    await audit(user, "communication.create", "Communication", c.id, { after: { patientId: p.id, channel: parsed.data.channel } }, tx);
  });
  revalidatePath(`/pacientes/${p.id}/comunicacao`);
  revalidatePath("/pacientes/relacionamento");
  return { ok: true, message: "Contato registrado." };
}
