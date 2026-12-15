"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/server/auth";
import { audit } from "@/server/audit";
import { formObject, formValues, zodFieldErrors, type ActionState } from "@/lib/action";
import { patientSchema, guardianSchema } from "@/lib/patient-schema";
import { parseDateOnly, formatCpf } from "@/lib/format";
import type { Prisma } from "@/generated/prisma/client";
import { z } from "zod";

function readPatientForm(form: FormData) {
  const obj: Record<string, unknown> = formObject(form);
  try {
    obj.guardians = JSON.parse(String(form.get("$guardians") ?? "[]"));
  } catch {
    obj.guardians = [];
  }
  return obj;
}

function toPatientData(d: z.output<typeof patientSchema>) {
  const { guardians: _g, birthDate, firstVisitAt, nextReviewAt, ...rest } = d;
  void _g;
  const data: Record<string, unknown> = { ...rest };
  for (const [k, v] of Object.entries(data)) if (v === undefined) data[k] = null;
  data.state = d.state?.toUpperCase() ?? null;
  data.birthDate = parseDateOnly(birthDate);
  data.firstVisitAt = parseDateOnly(firstVisitAt);
  data.nextReviewAt = parseDateOnly(nextReviewAt);
  return data as Omit<Prisma.PatientUncheckedCreateInput, "clinicId" | "recordNumber">;
}

function guardianData(g: z.output<typeof guardianSchema>) {
  const { id: _id, ...rest } = g;
  void _id;
  const out: Record<string, unknown> = { ...rest };
  for (const [k, v] of Object.entries(out)) if (v === undefined) out[k] = null;
  return out as Omit<Prisma.GuardianUncheckedCreateInput, "patientId">;
}

function guardianErrors(fieldErrors: Record<string, string>) {
  // "guardians.0.name" → mensagem legível no topo da lista de responsáveis
  const g = Object.entries(fieldErrors).find(([k]) => k.startsWith("guardians."));
  if (g) {
    const idx = Number(g[0].split(".")[1]);
    fieldErrors.guardians = `Responsável ${idx + 1}: ${g[1]}`;
  }
  return fieldErrors;
}

export async function createPatientAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("patients.write");
  const parsed = patientSchema.safeParse(readPatientForm(form));
  if (!parsed.success) {
    return { fieldErrors: guardianErrors(zodFieldErrors(parsed.error)), values: formValues(form), error: "Confira os campos destacados." };
  }
  const d = parsed.data;
  if (d.cpf) {
    const dup = await db.patient.findFirst({ where: { clinicId: user.clinicId, cpf: d.cpf }, select: { fullName: true, recordNumber: true } });
    if (dup) {
      return {
        fieldErrors: { cpf: `CPF ${formatCpf(d.cpf)} já cadastrado: ${dup.fullName} (prontuário nº ${dup.recordNumber}).` },
        values: formValues(form),
        error: "Este paciente já existe.",
      };
    }
  }

  const patient = await db.$transaction(async (tx) => {
    // Número de prontuário sequencial e sem repetição, mesmo com cadastros simultâneos
    const clinic = await tx.clinic.update({
      where: { id: user.clinicId },
      data: { nextRecordNumber: { increment: 1 } },
      select: { nextRecordNumber: true },
    });
    const recordNumber = clinic.nextRecordNumber - 1;
    const created = await tx.patient.create({
      data: { ...toPatientData(d), clinicId: user.clinicId, recordNumber, guardians: { create: d.guardians.map(guardianData) } },
    });
    // Base legal do tratamento de dados de saúde (LGPD art. 11, II, "f": tutela da saúde)
    await tx.consent.create({
      data: {
        clinicId: user.clinicId,
        patientId: created.id,
        purpose: "Tratamento de dados pessoais e de saúde para a prestação do atendimento odontológico e a guarda do prontuário",
        legalBasis: "Tutela da saúde (LGPD, art. 11, II, f) e obrigação legal de guarda do prontuário",
      },
    });
    await audit(user, "patient.create", "Patient", created.id, { after: { recordNumber, fullName: created.fullName } }, tx);
    return created;
  });

  revalidatePath("/pacientes");
  redirect(`/pacientes/${patient.id}?novo=1`);
}

export async function updatePatientAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("patients.write");
  const id = String(form.get("$id") ?? "");
  const before = await db.patient.findFirst({ where: { id, clinicId: user.clinicId }, include: { guardians: true } });
  if (!before) return { error: "Paciente não encontrado." };
  const parsed = patientSchema.safeParse(readPatientForm(form));
  if (!parsed.success) {
    return { fieldErrors: guardianErrors(zodFieldErrors(parsed.error)), values: formValues(form), error: "Confira os campos destacados." };
  }
  const d = parsed.data;
  if (d.cpf && d.cpf !== before.cpf) {
    const dup = await db.patient.findFirst({ where: { clinicId: user.clinicId, cpf: d.cpf, id: { not: id } }, select: { fullName: true, recordNumber: true } });
    if (dup) return { fieldErrors: { cpf: `CPF já cadastrado: ${dup.fullName} (prontuário nº ${dup.recordNumber}).` }, values: formValues(form), error: "CPF duplicado." };
  }

  await db.$transaction(async (tx) => {
    const after = await tx.patient.update({ where: { id }, data: toPatientData(d) });
    // Responsáveis: atualiza os existentes, cria os novos, remove os que saíram da lista
    const keep = new Set(d.guardians.filter((g) => g.id).map((g) => g.id!));
    const removed = before.guardians.filter((g) => !keep.has(g.id));
    if (removed.length) await tx.guardian.deleteMany({ where: { id: { in: removed.map((g) => g.id) }, patientId: id } });
    for (const g of d.guardians) {
      if (g.id && before.guardians.some((b) => b.id === g.id)) await tx.guardian.update({ where: { id: g.id }, data: guardianData(g) });
      else await tx.guardian.create({ data: { ...guardianData(g), patientId: id } });
    }
    const { guardians: beforeGuardians, ...beforePatient } = before;
    await audit(user, "patient.update", "Patient", id, { before: { ...beforePatient, guardians: beforeGuardians }, after: { ...after, guardians: d.guardians } }, tx);
  });

  revalidatePath(`/pacientes/${id}`, "layout");
  return { ok: true, message: "Cadastro atualizado." };
}

export async function setPatientStatusAction(form: FormData) {
  const user = await requireUser("patients.write");
  const id = String(form.get("id"));
  const status = String(form.get("status"));
  if (!["LEAD", "ACTIVE", "IN_TREATMENT", "DISCHARGED", "INACTIVE"].includes(status)) return;
  const before = await db.patient.findFirst({ where: { id, clinicId: user.clinicId }, select: { status: true } });
  if (!before) return;
  await db.patient.update({ where: { id }, data: { status: status as never } });
  await audit(user, "patient.update", "Patient", id, { before, after: { status } });
  revalidatePath(`/pacientes/${id}`, "layout");
}

export async function saveNotesAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("patients.write");
  const id = String(form.get("id"));
  const notes = String(form.get("notes") ?? "").slice(0, 4000);
  const nextReviewAt = parseDateOnly(String(form.get("nextReviewAt") ?? ""));
  const before = await db.patient.findFirst({ where: { id, clinicId: user.clinicId }, select: { notes: true, nextReviewAt: true } });
  if (!before) return { error: "Paciente não encontrado." };
  await db.patient.update({ where: { id }, data: { notes: notes || null, nextReviewAt } });
  await audit(user, "patient.update", "Patient", id, { before, after: { notes, nextReviewAt } });
  revalidatePath(`/pacientes/${id}`, "layout");
  return { ok: true, message: "Observações salvas." };
}

export async function addConsentAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("patients.write");
  const patientId = String(form.get("patientId"));
  const purpose = String(form.get("purpose") ?? "").trim();
  const legalBasis = String(form.get("legalBasis") ?? "").trim();
  if (purpose.length < 5) return { fieldErrors: { purpose: "Descreva a finalidade." } };
  if (legalBasis.length < 3) return { fieldErrors: { legalBasis: "Informe a base legal." } };
  const p = await db.patient.findFirst({ where: { id: patientId, clinicId: user.clinicId }, select: { id: true } });
  if (!p) return { error: "Paciente não encontrado." };
  const c = await db.consent.create({ data: { clinicId: user.clinicId, patientId, purpose, legalBasis, notes: String(form.get("notes") ?? "") || null } });
  await audit(user, "consent.create", "Consent", c.id, { after: c });
  revalidatePath(`/pacientes/${patientId}`, "layout");
  return { ok: true, message: "Consentimento registrado." };
}

export async function revokeConsentAction(form: FormData) {
  const user = await requireUser("patients.write");
  const id = String(form.get("id"));
  const c = await db.consent.findFirst({ where: { id, clinicId: user.clinicId } });
  if (!c || c.revokedAt) return;
  await db.consent.update({ where: { id }, data: { revokedAt: new Date() } });
  await audit(user, "consent.revoke", "Consent", id);
  revalidatePath(`/pacientes/${c.patientId}`, "layout");
}
