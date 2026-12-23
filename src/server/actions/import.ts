"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/server/auth";
import { audit } from "@/server/audit";
import { patientSchema } from "@/lib/patient-schema";
import { IMPORT_MAX_ROWS, rowToPatient, type ImportRow } from "@/lib/patient-import";
import { formatCpf, parseDateOnly } from "@/lib/format";
import type { ActionState } from "@/lib/action";
import type { Prisma } from "@/generated/prisma/client";

export type ImportProblem = { line: number; name: string; reason: string };
export type ImportState = ActionState & { ready?: number; problems?: ImportProblem[]; imported?: number; checked?: boolean };

const FIELD_LABEL: Record<string, string> = {
  fullName: "nome", cpf: "CPF", birthDate: "data de nascimento", whatsapp: "contato", phone: "telefone", email: "e-mail",
  zip: "CEP", firstVisitAt: "primeiro atendimento", guardians: "responsável", state: "UF",
};

type Patient = z.output<typeof patientSchema>;

/** Confere cada linha com as mesmas regras do cadastro manual. Nada é gravado aqui. */
async function check(clinicId: string, rows: ImportRow[]) {
  const ok: { line: number; data: Patient }[] = [];
  const problems: ImportProblem[] = [];
  const seenCpf = new Map<string, number>();
  const seenName = new Map<string, number>();

  const parsed = rows.map((r, i) => ({ line: i + 2, raw: r, result: patientSchema.safeParse(rowToPatient(r)) }));
  const cpfs = parsed.flatMap((p) => (p.result.success && p.result.data.cpf ? [p.result.data.cpf] : []));
  const names = parsed.flatMap((p) => (p.result.success ? [p.result.data.fullName] : []));
  const [byCpf, byName] = await Promise.all([
    cpfs.length ? db.patient.findMany({ where: { clinicId, cpf: { in: cpfs } }, select: { cpf: true, fullName: true, recordNumber: true } }) : [],
    names.length ? db.patient.findMany({ where: { clinicId, fullName: { in: names, mode: "insensitive" } }, select: { fullName: true, birthDate: true, recordNumber: true } }) : [],
  ]);

  for (const p of parsed) {
    const name = p.raw.fullName?.trim() || "(sem nome)";
    if (!p.result.success) {
      const issue = p.result.error.issues[0];
      const field = FIELD_LABEL[String(issue.path[0])] ?? String(issue.path[0]);
      const reason = issue.path[0] === "whatsapp" || issue.path[0] === "guardians" || issue.path[0] === "fullName" ? issue.message : `${field}: ${issue.message}`;
      problems.push({ line: p.line, name, reason });
      continue;
    }
    const d = p.result.data;
    const birth = d.birthDate ?? "";
    if (d.cpf) {
      const dup = byCpf.find((x) => x.cpf === d.cpf);
      if (dup) {
        problems.push({ line: p.line, name, reason: `CPF ${formatCpf(d.cpf)} já cadastrado (prontuário nº ${dup.recordNumber}).` });
        continue;
      }
      if (seenCpf.has(d.cpf)) {
        problems.push({ line: p.line, name, reason: `CPF repetido na planilha (linha ${seenCpf.get(d.cpf)}).` });
        continue;
      }
      seenCpf.set(d.cpf, p.line);
    }
    const sameName = byName.find((x) => x.fullName.toLowerCase() === d.fullName.toLowerCase() && (x.birthDate?.toISOString().slice(0, 10) ?? "") === birth);
    if (sameName) {
      problems.push({ line: p.line, name, reason: `Já existe paciente com este nome${birth ? " e nascimento" : ""} (prontuário nº ${sameName.recordNumber}).` });
      continue;
    }
    const key = `${d.fullName.toLowerCase()}|${birth}`;
    if (seenName.has(key)) {
      problems.push({ line: p.line, name, reason: `Paciente repetido na planilha (linha ${seenName.get(key)}).` });
      continue;
    }
    seenName.set(key, p.line);
    ok.push({ line: p.line, data: d });
  }
  return { ok, problems };
}

function patientData(d: Patient) {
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

function guardianData(g: Patient["guardians"][number]) {
  const { id: _id, ...rest } = g;
  void _id;
  const out: Record<string, unknown> = { ...rest };
  for (const [k, v] of Object.entries(out)) if (v === undefined) out[k] = null;
  return out as Omit<Prisma.GuardianUncheckedCreateInput, "patientId">;
}

const rowsSchema = z.array(z.record(z.string(), z.string().max(4000))).max(IMPORT_MAX_ROWS);

/** mode=check confere e mostra o resultado; mode=save confere de novo e grava só as linhas sem problema. */
export async function importPatientsAction(_: ImportState, form: FormData): Promise<ImportState> {
  const user = await requireUser("patients.write");
  let rows: ImportRow[];
  try {
    const parsed = rowsSchema.safeParse(JSON.parse(String(form.get("rows") ?? "[]")));
    if (!parsed.success) return { error: `A planilha pode ter no máximo ${IMPORT_MAX_ROWS} pacientes por vez. Divida em partes.` };
    rows = parsed.data as ImportRow[];
  } catch {
    return { error: "Não deu para ler a planilha. Escolha o arquivo de novo." };
  }
  if (!rows.length) return { error: "A planilha não tem pacientes." };

  const { ok, problems } = await check(user.clinicId, rows);
  if (form.get("mode") !== "save") return { checked: true, ready: ok.length, problems };
  if (!ok.length) return { checked: true, ready: 0, problems, error: "Nenhuma linha pode ser importada. Corrija a planilha e tente de novo." };

  await db.$transaction(
    async (tx) => {
      // Reserva de uma vez os números de prontuário, em sequência e sem repetir
      const clinic = await tx.clinic.update({ where: { id: user.clinicId }, data: { nextRecordNumber: { increment: ok.length } }, select: { nextRecordNumber: true } });
      const first = clinic.nextRecordNumber - ok.length;
      for (const [i, { data: d }] of ok.entries()) {
        const created = await tx.patient.create({
          data: { ...patientData(d), clinicId: user.clinicId, recordNumber: first + i, guardians: { create: d.guardians.map(guardianData) } },
          select: { id: true },
        });
        // Mesma base legal registrada no cadastro manual
        await tx.consent.create({
          data: {
            clinicId: user.clinicId,
            patientId: created.id,
            purpose: "Tratamento de dados pessoais e de saúde para a prestação do atendimento odontológico e a guarda do prontuário",
            legalBasis: "Tutela da saúde (LGPD, art. 11, II, f) e obrigação legal de guarda do prontuário",
          },
        });
      }
      await audit(user, "patient.import", "Patient", null, { after: { imported: ok.length, skipped: problems.length, firstRecord: first, lastRecord: first + ok.length - 1 } }, tx);
    },
    { timeout: 120_000 },
  );
  revalidatePath("/pacientes");
  return { ok: true, imported: ok.length, problems, message: `${ok.length} ${ok.length === 1 ? "paciente importado" : "pacientes importados"}.` };
}
