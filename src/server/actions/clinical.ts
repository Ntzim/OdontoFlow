"use server";

import { revalidatePath } from "next/cache";
import { evolutionHash } from "@/lib/integrity";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/server/auth";
import { audit } from "@/server/audit";
import { SPECS, sanitizeFormData } from "@/lib/clinical-forms";
import { formObject, formValues, zodFieldErrors, type ActionState } from "@/lib/action";
import { evolutionDraftKey, parseDraftKey } from "@/lib/drafts";
import { TOOTH_CONDITIONS, isValidTooth, SURFACES } from "@/lib/odontogram";
import type { ClinicalFormType, ToothCondition } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

async function ownPatient(clinicId: string, patientId: string) {
  return db.patient.findFirst({ where: { id: patientId, clinicId }, select: { id: true } });
}

// ─── Anamnese, inquérito e exame clínico (versionados) ────────────────────

export async function saveClinicalFormAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("clinical.write");
  const patientId = String(form.get("patientId"));
  const type = String(form.get("type")) as ClinicalFormType;
  const spec = SPECS[type as keyof typeof SPECS];
  if (!spec) return { error: "Formulário inválido." };
  if (!(await ownPatient(user.clinicId, patientId))) return { error: "Paciente não encontrado." };

  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("data") ?? "{}"));
  } catch {
    return { error: "Não foi possível ler o formulário." };
  }
  const data = sanitizeFormData(spec, raw);

  const clearDraft = { userId: user.id, patientId, key: type };
  const last = await db.clinicalForm.findFirst({ where: { patientId, type }, orderBy: { version: "desc" } });
  if (last && JSON.stringify(last.data) === JSON.stringify(data)) {
    await db.formDraft.deleteMany({ where: clearDraft });
    return { ok: true, message: "Nada mudou desde a última versão." };
  }

  const version = (last?.version ?? 0) + 1;
  await db.$transaction(async (tx) => {
    const saved = await tx.clinicalForm.create({
      data: { clinicId: user.clinicId, patientId, type, version, data: data as Prisma.InputJsonValue, createdById: user.id },
    });
    await tx.formDraft.deleteMany({ where: clearDraft });
    await audit(user, `form.${type.toLowerCase()}`, "ClinicalForm", saved.id, { after: { patientId, type, version } }, tx);
  });
  revalidatePath(`/pacientes/${patientId}`, "layout");
  return { ok: true, message: version === 1 ? `${spec.title} registrada.` : `Versão ${version} salva. As anteriores continuam no histórico.` };
}

// ─── Odontograma (somente acréscimo) ──────────────────────────────────────

const toothSchema = z.object({
  patientId: z.string().min(1),
  teeth: z.array(z.number().int()).min(1, "Selecione ao menos um dente."),
  surfaces: z.array(z.enum(SURFACES.map((s) => s.key) as [string, ...string[]])).default([]),
  condition: z.enum(TOOTH_CONDITIONS.map((c) => c.key) as [string, ...string[]]),
  status: z.enum(["EXISTING", "PLANNED", "DONE"]),
  notes: z.string().max(1000).optional(),
});

export async function recordTeethAction(input: z.input<typeof toothSchema>): Promise<ActionState> {
  const user = await requireUser("clinical.write");
  const parsed = toothSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const d = parsed.data;
  if (!d.teeth.every(isValidTooth)) return { error: "Dente inválido." };
  if (!(await ownPatient(user.clinicId, d.patientId))) return { error: "Paciente não encontrado." };

  await db.$transaction(async (tx) => {
    await tx.toothRecord.createMany({
      data: d.teeth.map((tooth) => ({
        clinicId: user.clinicId,
        patientId: d.patientId,
        tooth,
        surfaces: d.surfaces,
        condition: d.condition as ToothCondition,
        status: d.status,
        notes: d.notes?.trim() || null,
        createdById: user.id,
      })),
    });
    await audit(user, "odontogram.record", "Patient", d.patientId, { after: d }, tx);
  });
  revalidatePath(`/pacientes/${d.patientId}`, "layout");
  return { ok: true, message: d.teeth.length === 1 ? `Dente ${d.teeth[0]} registrado.` : `${d.teeth.length} dentes registrados.` };
}

// ─── Evolução clínica ─────────────────────────────────────────────────────

const evolutionSchema = z.object({
  id: z.string().optional(),
  patientId: z.string().min(1),
  amendsId: z.string().optional(),
  performedAt: z.string({ error: "Informe data e hora." }).regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Data e hora inválidas."),
  procedure: z.string({ error: "Informe o procedimento realizado." }).min(2, "Informe o procedimento realizado.").max(300),
  teeth: z.string().max(200).optional(),
  materials: z.string().max(2000).optional(),
  anesthetics: z.string().max(1000).optional(),
  description: z.string().max(8000).optional(),
  complications: z.string().max(4000).optional(),
  instructions: z.string().max(4000).optional(),
  notes: z.string().max(4000).optional(),
});

/** "2026-12-14T15:30" digitado no fuso de São Paulo → instante UTC. */
function parseLocalDateTime(v: string) {
  return new Date(`${v}:00-03:00`);
}

export async function saveEvolutionAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("clinical.write");
  const parsed = evolutionSchema.safeParse(formObject(form));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: formValues(form), error: "Confira os campos destacados." };
  const { id, patientId, amendsId, performedAt, ...rest } = parsed.data;
  const finalize = form.get("$finalize") === "1";
  if (!(await ownPatient(user.clinicId, patientId))) return { error: "Paciente não encontrado." };

  const rawKey = form.get("$draftKey");
  const draftKey = parseDraftKey(rawKey)?.type === "evolution" ? String(rawKey) : null;
  const when = parseLocalDateTime(performedAt);
  if (when.getTime() > Date.now() + 5 * 60_000) return { fieldErrors: { performedAt: "A data não pode estar no futuro." }, values: formValues(form) };

  const fields = {
    procedure: rest.procedure,
    teeth: rest.teeth ?? null,
    materials: rest.materials ?? null,
    anesthetics: rest.anesthetics ?? null,
    description: rest.description ?? null,
    complications: rest.complications ?? null,
    instructions: rest.instructions ?? null,
    notes: rest.notes ?? null,
    performedAt: when,
  };

  if (amendsId) {
    const original = await db.evolution.findFirst({ where: { id: amendsId, patientId, clinicId: user.clinicId, status: "FINALIZED" } });
    if (!original) return { error: "Evolução original não encontrada." };
  }

  const result = await db.$transaction(async (tx) => {
    let evo;
    if (id) {
      const before = await tx.evolution.findFirst({ where: { id, patientId, clinicId: user.clinicId } });
      if (!before) return { error: "Evolução não encontrada." };
      // Evolução finalizada é imutável: correções viram um novo registro
      if (before.status === "FINALIZED") return { error: "Esta evolução já foi finalizada e não pode ser alterada. Use “Registrar correção”." };
      evo = await tx.evolution.update({ where: { id }, data: fields });
      await audit(user, "evolution.update", "Evolution", id, { before, after: evo }, tx);
    } else {
      evo = await tx.evolution.create({
        data: { ...fields, clinicId: user.clinicId, patientId, professionalId: user.professionalId, createdById: user.id, amendsId: amendsId ?? null },
      });
      await audit(user, amendsId ? "evolution.amend" : "evolution.create", "Evolution", evo.id, { after: evo }, tx);
    }
    if (finalize) {
      const hash = evolutionHash({ ...evo, patientId });
      evo = await tx.evolution.update({
        where: { id: evo.id },
        data: { status: "FINALIZED", finalizedAt: new Date(), finalizedById: user.id, contentHash: hash },
      });
      await audit(user, "evolution.finalize", "Evolution", evo.id, { after: { contentHash: hash } }, tx);
    }
    if (draftKey) await tx.formDraft.deleteMany({ where: { userId: user.id, patientId, key: draftKey } });
    return { evo };
  });

  if ("error" in result) return { error: result.error, values: formValues(form) };
  revalidatePath(`/pacientes/${patientId}`, "layout");
  revalidatePath("/");
  return { ok: true, message: finalize ? "Evolução finalizada e protegida contra alterações." : "Rascunho salvo." };
}

export async function discardDraftAction(form: FormData) {
  const user = await requireUser("clinical.write");
  const id = String(form.get("id"));
  const evo = await db.evolution.findFirst({ where: { id, clinicId: user.clinicId, status: "DRAFT" } });
  if (!evo) return;
  await db.$transaction(async (tx) => {
    await audit(user, "evolution.discard", "Evolution", id, { before: evo }, tx);
    await tx.evolution.delete({ where: { id } });
    await tx.formDraft.deleteMany({ where: { patientId: evo.patientId, key: evolutionDraftKey("edit", id) } });
  });
  revalidatePath(`/pacientes/${evo.patientId}`, "layout");
}

/** Descarta o que foi digitado e nunca virou registro (rascunho automático do próprio usuário). */
export async function discardAutoDraftAction(form: FormData) {
  const user = await requireUser("clinical.write");
  const d = await db.formDraft.findFirst({ where: { id: String(form.get("id")), userId: user.id, clinicId: user.clinicId } });
  if (!d) return;
  await db.formDraft.deleteMany({ where: { id: d.id, userId: user.id } });
  revalidatePath(`/pacientes/${d.patientId}`, "layout");
}

export async function acknowledgeEvolutionAction(form: FormData) {
  const user = await requireUser("clinical.write");
  const id = String(form.get("id"));
  const by = String(form.get("by") ?? "").trim().slice(0, 160);
  const evo = await db.evolution.findFirst({ where: { id, clinicId: user.clinicId, status: "FINALIZED", patientAckAt: null } });
  if (!evo || by.length < 3) return;
  // A ciência não altera o conteúdo (nem o hash): só registra quem tomou ciência e quando
  await db.evolution.update({ where: { id }, data: { patientAckAt: new Date(), patientAckBy: by } });
  await audit(user, "evolution.ack", "Evolution", id, { after: { by } });
  revalidatePath(`/pacientes/${evo.patientId}`, "layout");
}

