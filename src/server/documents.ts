import "server-only";
import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { db } from "@/lib/db";
import { formatCpf, formatDateOnly, formatDateTime, formatMoney, formatPhone, numberToWordsBRL } from "@/lib/format";
import { DOC_META, longDate, type ChartSection, type DocKind } from "@/lib/documents";
import { readStoredFile } from "@/server/storage";
import { registerFonts, type PdfImage, type PdfLocation, type PdfProfessional } from "@/server/pdf/theme";
import { LetterheadPdf, type LetterheadInput } from "@/server/pdf/letterhead";
import { ChartPdf, type ChartInput } from "@/server/pdf/chart";
import type { CurrentUser } from "@/server/auth";

async function imageFor(clinicId: string, fileId: string | null): Promise<PdfImage | null> {
  if (!fileId) return null;
  const f = await db.storedFile.findFirst({ where: { id: fileId, clinicId } });
  if (!f) return null;
  // O gerador de PDF aceita PNG e JPG; WebP fica de fora (a tela de configurações avisa).
  const format = f.mimeType === "image/png" ? "png" : f.mimeType === "image/jpeg" ? "jpg" : null;
  if (!format) return null;
  try {
    return { data: await readStoredFile(f.storageKey), format };
  } catch {
    return null;
  }
}

export async function professionalFor(user: CurrentUser, professionalId?: string | null) {
  const where = professionalId ? { id: professionalId, clinicId: user.clinicId } : user.professionalId ? { id: user.professionalId, clinicId: user.clinicId } : { clinicId: user.clinicId };
  return db.professional.findFirst({ where, orderBy: { createdAt: "asc" } });
}

/** Quem assina o que a pessoa emite: só o cadastro profissional dela. Nunca o nome e o CRO de outra dentista. */
export async function signingProfessional(user: CurrentUser) {
  if (!user.professionalId) return null;
  return db.professional.findFirst({ where: { id: user.professionalId, clinicId: user.clinicId } });
}

/** Aviso quando a pessoa ainda não tem CRO cadastrado. */
export function missingCroMessage(user: CurrentUser, what = "emitir documentos") {
  return user.role === "OWNER"
    ? `Antes de ${what}, preencha seus dados profissionais (nome e CRO) em Configurações.`
    : `Seu CRO ainda não está cadastrado. Para ${what}, peça à responsável pelo consultório para cadastrá-lo em Configurações › Usuários.`;
}

/** Com professionalId: o documento já tem quem assinou (reemitir). Sem ele: quem está emitindo agora. */
export async function pdfProfessional(user: CurrentUser, professionalId?: string | null): Promise<{ id: string; pdf: PdfProfessional } | null> {
  const p = professionalId ? await professionalFor(user, professionalId) : await signingProfessional(user);
  if (!p) return null;
  return {
    id: p.id,
    pdf: {
      fullName: p.fullName,
      displayName: p.displayName,
      title: p.title,
      cro: p.cro,
      croUf: p.croUf,
      phone: formatPhone(p.whatsapp || p.phone) || null,
      brandColor: /^#[0-9a-f]{6}$/i.test(p.brandColor) ? p.brandColor : "#3B87AE",
      logo: await imageFor(user.clinicId, p.logoFileId),
      signature: await imageFor(user.clinicId, p.signatureFileId),
    },
  };
}

type LocationRow = { street: string; number: string | null; complement: string | null; district: string | null; city: string; state: string; zip: string | null; phone: string | null };

export function pdfLocation(l: LocationRow | null): PdfLocation {
  if (!l) return null;
  const line1 = [`${l.street}${l.number ? `, ${l.number}` : ""}`, l.complement].filter(Boolean).join(" - ");
  const line2 = [l.district, `${l.city} - ${l.state}`, l.zip ? `${l.zip.replace(/^(\d{5})(\d{3})$/, "$1-$2")}` : null].filter(Boolean).join(", ");
  return { line1, line2, city: l.city, phone: formatPhone(l.phone) || null };
}

export function patientAddress(p: { street: string | null; number: string | null; complement: string | null; district: string | null; city: string | null; state: string | null; zip: string | null }) {
  if (!p.street && !p.city) return null;
  return [
    [p.street, p.number].filter(Boolean).join(", "),
    p.complement,
    p.district,
    [p.city, p.state].filter(Boolean).join(" - "),
    p.zip ? p.zip.replace(/^(\d{5})(\d{3})$/, "$1-$2") : null,
  ]
    .filter(Boolean)
    .join(", ");
}

export async function buildChartInput(user: CurrentUser, opts: {
  patientId: string;
  sections: ChartSection[];
  professional: PdfProfessional;
  location: PdfLocation;
  code: string;
  date: Date;
  contract?: { amount?: number | null; noticeHours?: string | null };
}): Promise<ChartInput> {
  const p = await db.patient.findFirstOrThrow({
    where: { id: opts.patientId, clinicId: user.clinicId },
    include: { guardians: { orderBy: [{ isTreatmentResponsible: "desc" }, { createdAt: "asc" }] } },
  });
  const lastForm = (type: "ANAMNESIS" | "DENTAL_INQUIRY" | "CLINICAL_EXAM") =>
    db.clinicalForm.findFirst({ where: { patientId: p.id, type }, orderBy: { version: "desc" } }).then((f) =>
      f ? { data: (f.data ?? {}) as Record<string, unknown>, version: f.version, date: formatDateOnly(f.createdAt) ?? "" } : null,
    );
  const [anamnesis, inquiry, exam, evolutions, plan, teeth] = await Promise.all([
    lastForm("ANAMNESIS"),
    lastForm("DENTAL_INQUIRY"),
    lastForm("CLINICAL_EXAM"),
    db.evolution.findMany({ where: { patientId: p.id, status: "FINALIZED" }, orderBy: { performedAt: "asc" }, include: { professional: { select: { displayName: true } }, amends: { select: { performedAt: true } } } }),
    db.treatmentPlan.findFirst({
      where: { patientId: p.id, status: { notIn: ["CANCELLED", "REJECTED"] } },
      orderBy: [{ approvedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
      include: { options: { orderBy: { number: "asc" }, include: { items: { orderBy: { position: "asc" } } } }, chosenOption: { select: { number: true, title: true } } },
    }),
    db.toothRecord.findMany({ where: { patientId: p.id }, orderBy: { createdAt: "asc" } }),
  ]);
  const g = p.guardians[0] ?? null;
  const fmtDate = (d: Date | null) => (d ? formatDateOnly(d) : null);

  return {
    code: opts.code,
    sections: opts.sections,
    professional: opts.professional,
    location: opts.location,
    patient: {
      recordNumber: p.recordNumber,
      fullName: p.fullName,
      rg: p.rg,
      rgIssuer: p.rgIssuer,
      cpf: p.cpf ? formatCpf(p.cpf) : null,
      birthDate: fmtDate(p.birthDate),
      sex: p.sex,
      birthplace: p.birthplace,
      nationality: p.nationality,
      maritalStatus: p.maritalStatus,
      occupation: p.occupation,
      address: patientAddress(p),
      workAddress: p.workAddress,
      referredBy: p.referredBy,
      insurance: p.insurance,
      insuranceNumber: p.insuranceNumber,
      previousDentist: p.previousDentist,
      firstVisitAt: fmtDate(p.firstVisitAt),
    },
    guardian: g ? { name: g.name, rg: g.rg, rgIssuer: g.rgIssuer, cpf: g.cpf ? formatCpf(g.cpf) : null, maritalStatus: g.maritalStatus, kinship: g.kinship } : null,
    forms: { ANAMNESIS: anamnesis, DENTAL_INQUIRY: inquiry, CLINICAL_EXAM: exam },
    evolutions: evolutions.map((e) => ({
      date: formatDateTime(e.performedAt) ?? "",
      amendment: e.amends ? `Correção do registro de ${formatDateTime(e.amends.performedAt)}` : null,
      text: [
        `${e.procedure}${e.teeth ? ` (dentes ${e.teeth})` : ""}.`,
        e.anesthetics ? `Anestesia: ${e.anesthetics}.` : "",
        e.materials ? `Materiais: ${e.materials}.` : "",
        e.description ?? "",
        e.complications ? `Intercorrências: ${e.complications}` : "",
        e.instructions ? `Orientações: ${e.instructions}` : "",
        e.professional ? `— ${e.professional.displayName}` : "",
      ]
        .filter(Boolean)
        .join(" "),
      ack: e.patientAckAt ? `Ciência de ${e.patientAckBy} em ${formatDateTime(e.patientAckAt)}` : null,
    })),
    plan: plan
      ? {
          title: plan.title,
          options: plan.options.map((o) => {
            const total = o.items.reduce((s, it) => s + Number(it.unitPrice) * it.quantity - Number(it.discount), 0) - Number(o.discount);
            return {
              number: o.number,
              title: o.title,
              description: [o.description, o.risks ? `Riscos: ${o.risks}` : null, o.alternatives ? `Alternativas: ${o.alternatives}` : null, o.estimatedDuration ? `Tempo estimado: ${o.estimatedDuration}` : null].filter(Boolean).join("\n") || null,
              lines: o.items.map((it) => `${it.description}${it.teeth ? ` – dente(s) ${it.teeth}` : ""}${it.quantity > 1 ? ` × ${it.quantity}` : ""}`),
              total: o.items.length ? formatMoney(total) : null,
            };
          }),
          chosen: plan.chosenOption ? `Opção ${plan.chosenOption.number}${plan.chosenOption.title ? ` – ${plan.chosenOption.title}` : ""}` : null,
          execution: [plan.executionNotes, plan.paymentConditions ? `Pagamento: ${plan.paymentConditions}` : null].filter(Boolean).join("\n") || null,
        }
      : null,
    teeth: teeth.map((t) => ({ tooth: t.tooth, condition: t.condition, status: t.status, surfaces: t.surfaces, notes: t.notes, createdAt: t.createdAt.toISOString() })),
    contract: {
      amount: opts.contract?.amount != null ? formatMoney(opts.contract.amount) : null,
      amountWords: opts.contract?.amount != null ? numberToWordsBRL(opts.contract.amount) : null,
      noticeHours: opts.contract?.noticeHours ?? null,
      city: opts.location?.city ?? "",
    },
    place: opts.location?.city ?? "",
    dateText: longDate(opts.date),
  };
}

export async function renderChart(input: ChartInput) {
  registerFonts();
  return renderToBuffer(createElement(ChartPdf, input) as Parameters<typeof renderToBuffer>[0]);
}

export async function renderLetterhead(input: LetterheadInput) {
  registerFonts();
  return renderToBuffer(createElement(LetterheadPdf, input) as Parameters<typeof renderToBuffer>[0]);
}

export function letterheadTitle(kind: DocKind) {
  return DOC_META[kind].printTitle;
}

/** Código curto impresso no rodapé para localizar o documento no sistema. */
export const PREVIEW_ID = "previa00";

export function documentCode(id: string) {
  if (id === PREVIEW_ID) return "PRÉ-VISUALIZAÇÃO, sem validade";
  return `Doc. ${id.slice(-8).toUpperCase()}`;
}
