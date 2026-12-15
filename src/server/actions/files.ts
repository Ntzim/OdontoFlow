"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/server/auth";
import { audit } from "@/server/audit";
import { formValues, zodFieldErrors, type ActionState } from "@/lib/action";
import { parseDateOnly } from "@/lib/format";
import { todayLocal } from "@/lib/agenda";
import { CLINICAL_KINDS, isClinicalKind } from "@/lib/files";

const findFile = (clinicId: string, id: string) => db.storedFile.findFirst({ where: { id, clinicId, kind: { in: CLINICAL_KINDS }, patientId: { not: null } } });

function refresh(patientId: string | null) {
  revalidatePath("/exames", "layout");
  if (patientId) revalidatePath(`/pacientes/${patientId}`, "layout");
}

const schema = z.object({
  id: z.string(),
  kind: z.string().refine(isClinicalKind, { error: "Escolha o tipo." }),
  takenAt: z.string().refine((v) => !v || (parseDateOnly(v) !== null && v <= todayLocal()), { error: "Data inválida." }),
  notes: z.string().trim().max(2000, { error: "Máximo de 2000 caracteres." }),
});

/** Só os dados do anexo mudam; o arquivo original nunca é substituído. */
export async function updateFileAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("files.write");
  const parsed = schema.safeParse({ id: form.get("id"), kind: form.get("kind"), takenAt: form.get("takenAt") ?? "", notes: form.get("notes") ?? "" });
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const f = await findFile(user.clinicId, parsed.data.id);
  if (!f) return { error: "Arquivo não encontrado." };
  const data = { kind: parsed.data.kind as (typeof CLINICAL_KINDS)[number], takenAt: parseDateOnly(parsed.data.takenAt), notes: parsed.data.notes || null };
  await db.$transaction(async (tx) => {
    await tx.storedFile.update({ where: { id: f.id }, data });
    await audit(user, "file.update", "StoredFile", f.id, { before: { kind: f.kind, takenAt: f.takenAt, notes: f.notes }, after: data }, tx);
  });
  refresh(f.patientId);
  return { ok: true, message: "Dados do exame salvos." };
}

export async function archiveFileAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("files.write");
  const f = await findFile(user.clinicId, String(form.get("id") ?? ""));
  if (!f) return { error: "Arquivo não encontrado." };
  const restoring = !!f.archivedAt;
  const reason = String(form.get("reason") ?? "").trim().slice(0, 500);
  if (!restoring && reason.length < 5) return { error: "Explique o motivo (mínimo 5 caracteres).", fieldErrors: { reason: "Obrigatório." } };
  await db.$transaction(async (tx) => {
    await tx.storedFile.update({ where: { id: f.id }, data: { archivedAt: restoring ? null : new Date() } });
    await audit(user, restoring ? "file.restore" : "file.archive", "StoredFile", f.id, { after: { name: f.originalName, reason: reason || null } }, tx);
  });
  refresh(f.patientId);
  return { ok: true, message: restoring ? "Arquivo restaurado." : "Arquivo arquivado. O original continua guardado." };
}
