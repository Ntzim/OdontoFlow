import "server-only";
import { db } from "@/lib/db";
import { formatMoney, numberToWordsBRL } from "@/lib/format";
import { CHART_SECTIONS, DOC_META, fillTemplate, isDocKind, longDate, pendingBlanks, type ChartSection, type DocKind } from "@/lib/documents";
import type { CurrentUser } from "@/server/auth";
import { buildChartInput, documentCode, patientAddress, pdfLocation, pdfProfessional, renderChart, renderLetterhead } from "@/server/documents";

export type Prepared =
  | { ok: false; error: string; fieldErrors: Record<string, string> }
  | {
      ok: true;
      kind: DocKind;
      title: string;
      buffer: Buffer;
      patient: { id: string; fullName: string };
      professionalId: string;
      locationId: string | null;
      data: Record<string, unknown>;
    };

/** Lê "1.234,56" ou "1234.56". */
export function parseMoney(v: string | undefined | null) {
  if (!v) return null;
  const t = v.replace(/[R$\s]/g, "");
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
}

/**
 * Valida o formulário de emissão e gera o PDF em memória.
 * Usado pela emissão (que grava) e pela pré-visualização (que só mostra).
 */
export async function prepareDocument(user: CurrentUser, form: FormData, docId: string): Promise<Prepared> {
  const get = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v.trim() : "";
  };
  const fieldErrors: Record<string, string> = {};
  const kind = get("kind");
  if (!isDocKind(kind)) return { ok: false, error: "Tipo de documento inválido.", fieldErrors };
  const meta = DOC_META[kind];
  if (meta.layout === "quote") return { ok: false, error: "O orçamento é emitido na tela do plano de tratamento.", fieldErrors };

  const patient = await db.patient.findFirst({
    where: { id: get("patientId"), clinicId: user.clinicId },
    include: { guardians: { orderBy: [{ isTreatmentResponsible: "desc" }, { createdAt: "asc" }], take: 1 } },
  });
  if (!patient) return { ok: false, error: "Paciente não encontrado.", fieldErrors };

  const prof = await pdfProfessional(user);
  if (!prof) return { ok: false, error: "Cadastre os dados profissionais em Configurações antes de emitir documentos.", fieldErrors };

  const locationId = get("locationId") || null;
  const location = locationId ? await db.location.findFirst({ where: { id: locationId, clinicId: user.clinicId } }) : null;
  if (locationId && !location) fieldErrors.locationId = "Local inválido.";
  const loc = pdfLocation(location);

  const now = new Date();
  const code = documentCode(docId);

  let amount: number | null = null;
  if (meta.amount || meta.layout === "chart") {
    amount = parseMoney(get("amount"));
    if (Number.isNaN(amount)) fieldErrors.amount = "Valor inválido. Use o formato 1.250,00.";
    if (kind === "RECEIPT" && amount == null) fieldErrors.amount = "Informe o valor recebido.";
  }

  if (meta.layout === "chart") {
    const sections: ChartSection[] =
      kind === "CONTRACT" ? ["contrato"] : CHART_SECTIONS.map((s) => s.key).filter((k) => form.getAll("sections").includes(k));
    if (!sections.length) fieldErrors.sections = "Escolha pelo menos uma parte do prontuário.";
    const noticeHours = get("noticeHours") || null;
    if (noticeHours && !/^\d{1,3}$/.test(noticeHours)) fieldErrors.noticeHours = "Informe só o número de horas.";
    if (Object.keys(fieldErrors).length) return { ok: false, error: "Confira os campos destacados.", fieldErrors };

    const input = await buildChartInput(user, {
      patientId: patient.id,
      sections,
      professional: prof.pdf,
      location: loc,
      code,
      date: now,
      contract: { amount: Number.isNaN(amount) ? null : amount, noticeHours },
    });
    const buffer = await renderChart(input);
    return {
      ok: true,
      kind,
      title: kind === "CONTRACT" ? meta.label : sections.length === CHART_SECTIONS.length ? "Prontuário completo" : `Prontuário: ${sections.map((s) => CHART_SECTIONS.find((c) => c.key === s)!.label.toLowerCase()).join(", ")}`,
      buffer,
      patient: { id: patient.id, fullName: patient.fullName },
      professionalId: prof.id,
      locationId: location?.id ?? null,
      data: { sections, amount, noticeHours, place: input.place, dateText: input.dateText },
    };
  }

  // Papel timbrado
  const rawBody = get("body");
  const guardian = patient.guardians[0]?.name ?? null;
  const body = fillTemplate(
    rawBody,
    {
      patient: { fullName: patient.fullName, sex: patient.sex, cpf: patient.cpf, rg: patient.rg, address: patientAddress(patient) },
      guardian,
      professional: { name: prof.pdf.displayName, cro: `CRO-${prof.pdf.croUf} ${prof.pdf.cro}` },
      city: loc?.city ?? "",
      date: now,
      amount: Number.isNaN(amount) ? null : amount,
    },
    formatMoney,
    numberToWordsBRL,
  );
  if (!body) fieldErrors.body = kind === "PRESCRIPTION" ? "Escreva a prescrição." : "Escreva o texto do documento.";
  else if (body.length > 12000) fieldErrors.body = "Texto muito longo.";
  else {
    const blanks = pendingBlanks(body);
    if (blanks.length) fieldErrors.body = `Complete os trechos entre colchetes: ${blanks.join(", ")}.`;
    else if (/\{\{[^}]*\}\}/.test(body)) fieldErrors.body = "Há marcadores {{…}} que o sistema não reconhece. Confira o texto.";
  }
  const cid = meta.cid ? get("cid").slice(0, 20) : undefined;
  const title = (get("title") || meta.printTitle).slice(0, 120);
  if (!loc) fieldErrors.locationId = "Escolha o local de atendimento (endereço do rodapé).";
  if (Object.keys(fieldErrors).length) return { ok: false, error: "Confira os campos destacados.", fieldErrors };

  const dateText = longDate(now);
  const buffer = await renderLetterhead({
    code,
    title,
    centered: kind === "CERTIFICATE",
    body,
    cid: meta.cid ? cid ?? "" : undefined,
    place: loc?.city ?? "",
    dateText,
    professional: prof.pdf,
    location: loc,
    patientSigner: meta.patientSignature ? (guardian ?? patient.fullName) : null,
  });
  return {
    ok: true,
    kind,
    title: title || meta.label,
    buffer,
    patient: { id: patient.id, fullName: patient.fullName },
    professionalId: prof.id,
    locationId: location?.id ?? null,
    data: { body, cid: cid ?? null, amount, title, place: loc?.city ?? "", dateText },
  };
}
