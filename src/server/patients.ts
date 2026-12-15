import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { CLINICAL_KINDS, FILE_KIND_LABEL } from "@/lib/files";
import { METHOD_LABEL } from "@/lib/finance";
import { formatMoney } from "@/lib/format";
import type { CurrentUser } from "@/server/auth";

/** Paciente da clínica do usuário, ou 404. Nunca devolve paciente de outra clínica. */
export const getPatient = cache(async (user: CurrentUser, id: string) => {
  const p = await db.patient.findFirst({ where: { id, clinicId: user.clinicId }, include: { guardians: { orderBy: { createdAt: "asc" } } } });
  if (!p) notFound();
  return p;
});

export type TimelineEvent = {
  id: string;
  at: Date;
  kind: "cadastro" | "anamnese" | "inquerito" | "exame" | "evolucao" | "rascunho" | "odontograma" | "consulta" | "consentimento" | "documento" | "pagamento" | "estorno" | "anexo";
  title: string;
  detail?: string;
  href?: string;
};

const FORM_KIND = { ANAMNESIS: "anamnese", DENTAL_INQUIRY: "inquerito", CLINICAL_EXAM: "exame" } as const;
const FORM_TITLE = { ANAMNESIS: "Anamnese registrada", DENTAL_INQUIRY: "Inquérito odontológico registrado", CLINICAL_EXAM: "Exame clínico registrado" } as const;
const APPT = { SCHEDULED: "agendada", CONFIRMED: "confirmada", WAITING: "aguardando", IN_PROGRESS: "em atendimento", COMPLETED: "realizada", CANCELLED: "cancelada", NO_SHOW: "falta" } as const;

export async function getTimeline(patientId: string, clinical: boolean, finance: boolean): Promise<TimelineEvent[]> {
  const base = `/pacientes/${patientId}`;
  const [patient, forms, evolutions, teeth, appts, consents, docs, files, payments] = await Promise.all([
    db.patient.findUniqueOrThrow({ where: { id: patientId }, select: { createdAt: true, recordNumber: true } }),
    clinical ? db.clinicalForm.findMany({ where: { patientId }, select: { id: true, type: true, version: true, createdAt: true } }) : [],
    clinical ? db.evolution.findMany({ where: { patientId }, select: { id: true, procedure: true, performedAt: true, status: true, amendsId: true, teeth: true } }) : [],
    clinical ? db.toothRecord.findMany({ where: { patientId }, select: { tooth: true, createdAt: true } }) : [],
    db.appointment.findMany({ where: { patientId }, select: { id: true, startAt: true, status: true, title: true, procedure: { select: { name: true } } } }),
    db.consent.findMany({ where: { patientId }, select: { id: true, purpose: true, grantedAt: true } }),
    db.document.findMany({ where: { patientId }, select: { id: true, title: true, issuedAt: true, status: true } }),
    clinical ? db.storedFile.findMany({ where: { patientId, archivedAt: null, kind: { in: CLINICAL_KINDS } }, select: { id: true, kind: true, originalName: true, createdAt: true } }) : [],
    finance ? db.payment.findMany({ where: { patientId }, select: { id: true, amount: true, method: true, paidAt: true, cancelledAt: true, receivableId: true } }) : [],
  ]);

  const events: TimelineEvent[] = [{ id: "cad", at: patient.createdAt, kind: "cadastro", title: "Paciente cadastrado", detail: `Prontuário nº ${patient.recordNumber}` }];
  for (const f of forms) events.push({ id: f.id, at: f.createdAt, kind: FORM_KIND[f.type], title: FORM_TITLE[f.type], detail: f.version > 1 ? `versão ${f.version}` : undefined, href: f.type === "CLINICAL_EXAM" ? `${base}/prontuario` : `${base}/anamnese` });
  for (const e of evolutions) {
    events.push({
      id: e.id,
      at: e.performedAt,
      kind: e.status === "DRAFT" ? "rascunho" : "evolucao",
      title: e.amendsId ? `Correção de evolução: ${e.procedure}` : e.status === "DRAFT" ? `Rascunho de evolução: ${e.procedure}` : e.procedure,
      detail: e.teeth ? `Dentes ${e.teeth}` : undefined,
      href: `${base}/prontuario#evolucao-${e.id}`,
    });
  }
  // Odontograma: agrupa por dia
  const byDay = new Map<string, { at: Date; teeth: Set<number> }>();
  for (const t of teeth) {
    const k = t.createdAt.toISOString().slice(0, 10);
    const g = byDay.get(k) ?? { at: t.createdAt, teeth: new Set() };
    g.teeth.add(t.tooth);
    byDay.set(k, g);
  }
  for (const [k, g] of byDay) events.push({ id: `odo-${k}`, at: g.at, kind: "odontograma", title: "Odontograma atualizado", detail: `${g.teeth.size} ${g.teeth.size === 1 ? "dente" : "dentes"}: ${[...g.teeth].sort().join(", ")}`, href: `${base}/odontograma` });
  for (const a of appts) events.push({ id: a.id, at: a.startAt, kind: "consulta", title: `Consulta ${APPT[a.status]}`, detail: a.procedure?.name ?? a.title ?? undefined, href: `${base}/consultas` });
  for (const c of consents) events.push({ id: c.id, at: c.grantedAt, kind: "consentimento", title: "Consentimento registrado", detail: c.purpose, href: `${base}/observacoes` });
  for (const d of docs) events.push({ id: d.id, at: d.issuedAt, kind: "documento", title: d.title, detail: d.status === "VOIDED" ? "anulado" : "documento emitido", href: `/documentos/${d.id}` });
  for (const f of files) events.push({ id: f.id, at: f.createdAt, kind: "anexo", title: `${FILE_KIND_LABEL[f.kind]} anexada ao prontuário`.replace(/^(Laudo|Documento externo|Modelo 3D|Outro) anexada/, "$1 anexado"), detail: f.originalName, href: `/exames/${f.id}` });
  for (const p of payments) events.push({ id: p.id, at: p.paidAt, kind: p.cancelledAt ? "estorno" : "pagamento", title: `${p.cancelledAt ? "Pagamento estornado" : "Pagamento recebido"}: ${formatMoney(p.amount)}`, detail: METHOD_LABEL[p.method], href: p.receivableId ? `/financeiro/receber/${p.receivableId}` : `${base}/financeiro` });

  return events.sort((a, b) => b.at.getTime() - a.at.getTime());
}
