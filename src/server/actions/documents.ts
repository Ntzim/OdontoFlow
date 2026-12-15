"use server";

import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/server/auth";
import { audit } from "@/server/audit";
import { readStoredFile, saveFile } from "@/server/storage";
import { documentCode, pdfLocation, pdfProfessional, renderLetterhead } from "@/server/documents";
import { prepareDocument } from "@/server/document-issue";
import { DOC_META, SIGNER_RELATIONS, isDocKind, longDate, needsSignature, signatureStatement, type ScreenSignature } from "@/lib/documents";
import { sniffFile } from "@/lib/files";
import { formatDateTime } from "@/lib/format";
import { formValues, zodFieldErrors, type ActionState } from "@/lib/action";

function newId() {
  // mesmo formato aproximado de um cuid (minúsculas e dígitos), gerado antes para ir impresso no PDF
  return "d" + randomBytes(12).toString("hex");
}

export async function issueDocumentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("documents.issue");
  const id = newId();
  const prepared = await prepareDocument(user, form, id);
  if (!prepared.ok) return { error: prepared.error, fieldErrors: prepared.fieldErrors, values: formValues(form) };

  const stamp = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(new Date()).replace(/\//g, "-");
  const fileName = `${DOC_META[prepared.kind].label} - ${prepared.patient.fullName} - ${stamp}.pdf`.replace(/[\\/:*?"<>|]/g, "");
  const saved = await saveFile(user.clinicId, prepared.buffer, "pdf");

  await db.$transaction(async (tx) => {
    const file = await tx.storedFile.create({
      data: {
        clinicId: user.clinicId,
        patientId: prepared.patient.id,
        kind: "GENERATED_PDF",
        originalName: fileName,
        mimeType: "application/pdf",
        size: saved.size,
        storageKey: saved.storageKey,
        sha256: saved.sha256,
        uploadedById: user.id,
      },
    });
    await tx.document.create({
      data: {
        id,
        clinicId: user.clinicId,
        patientId: prepared.patient.id,
        professionalId: prepared.professionalId,
        locationId: prepared.locationId,
        type: prepared.kind,
        title: prepared.title,
        data: { ...prepared.data, sha256: saved.sha256 } as object,
        fileId: file.id,
        issuedById: user.id,
      },
    });
    await audit(user, "document.issue", "Document", id, { after: { type: prepared.kind, title: prepared.title, patientId: prepared.patient.id, sha256: saved.sha256 } }, tx);
  });
  revalidatePath(`/pacientes/${prepared.patient.id}`, "layout");
  redirect(`/documentos/${id}?emitido=1`);
}

const voidSchema = z.object({
  id: z.string().min(1),
  reason: z.string().trim().min(5, { error: "Explique o motivo (mínimo 5 caracteres)." }).max(500),
});

export async function voidDocumentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("documents.issue");
  const parsed = voidSchema.safeParse({ id: form.get("id"), reason: form.get("reason") });
  if (!parsed.success) return { error: "Confira os campos.", fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const doc = await db.document.findFirst({ where: { id: parsed.data.id, clinicId: user.clinicId } });
  if (!doc) return { error: "Documento não encontrado." };
  if (doc.status === "VOIDED") return { error: "Este documento já foi anulado." };
  await db.$transaction(async (tx) => {
    await tx.document.update({ where: { id: doc.id }, data: { status: "VOIDED", voidedAt: new Date(), voidReason: parsed.data.reason } });
    await audit(user, "document.void", "Document", doc.id, { before: { status: doc.status }, after: { status: "VOIDED", reason: parsed.data.reason } }, tx);
  });
  revalidatePath(`/documentos/${doc.id}`);
  return { ok: true, message: "Documento anulado. O arquivo original continua guardado." };
}

export async function markSignedAction(form: FormData) {
  const user = await requireUser("documents.issue");
  const id = String(form.get("id") ?? "");
  const doc = await db.document.findFirst({ where: { id, clinicId: user.clinicId } });
  if (!doc || doc.status !== "ISSUED") return;
  await db.$transaction(async (tx) => {
    await tx.document.update({ where: { id }, data: { status: "SIGNED", signedAt: new Date() } });
    await audit(user, "document.sign", "Document", id, { before: { status: "ISSUED" }, after: { status: "SIGNED" } }, tx);
  });
  revalidatePath(`/documentos/${id}`);
}

const signSchema = z.object({
  id: z.string().min(1),
  signer: z.string().trim().min(3, { error: "Escreva o nome completo de quem assina." }).max(160),
  relation: z.enum(SIGNER_RELATIONS, { error: "Escolha quem está assinando." }),
  accepted: z.literal("1", { error: "Marque que leu e concorda com o documento." }),
  signature: z.string({ error: "Falta a assinatura." }).regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/, { error: "Falta a assinatura." }).max(700_000, { error: "A imagem da assinatura ficou grande demais. Limpe e assine de novo." }),
});

/**
 * Assinatura colhida na tela. O PDF emitido não é alterado: gera-se uma folha de assinatura à parte,
 * ligada a ele pelo SHA-256. É assinatura eletrônica simples, sem certificado ICP-Brasil.
 */
export async function signDocumentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("documents.issue");
  const parsed = signSchema.safeParse({ id: form.get("id"), signer: form.get("signer") ?? "", relation: form.get("relation"), accepted: form.get("accepted"), signature: form.get("signature") ?? "" });
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error) };
  const d = parsed.data;
  const png = Buffer.from(d.signature.slice(d.signature.indexOf(",") + 1), "base64");
  if (sniffFile(png)?.mime !== "image/png") return { error: "A imagem da assinatura não é válida. Limpe e assine de novo.", fieldErrors: { signature: "Assine de novo." } };

  const doc = await db.document.findFirst({
    where: { id: d.id, clinicId: user.clinicId },
    include: { file: true, location: true, patient: { select: { fullName: true } } },
  });
  if (!doc) return { error: "Documento não encontrado." };
  if (doc.status !== "ISSUED") return { error: doc.status === "VOIDED" ? "Este documento foi anulado." : "Este documento já está assinado." };
  if (!needsSignature(doc.type)) return { error: "Este tipo de documento não leva assinatura do paciente." };

  // Confere que o arquivo guardado ainda é o que foi emitido
  const original = doc.file ? await readStoredFile(doc.file.storageKey).catch(() => null) : null;
  if (!doc.file || !original) return { error: "O PDF deste documento não foi encontrado. Emita de novo antes de assinar." };
  const sha256 = createHash("sha256").update(original).digest("hex");
  if (sha256 !== doc.file.sha256) return { error: "O PDF guardado não confere com o que foi emitido. Não assine: emita o documento de novo." };

  const prof = await pdfProfessional(user, doc.professionalId);
  if (!prof) return { error: "Cadastre os dados profissionais em Configurações." };
  const h = await headers();
  const now = new Date();
  const statement = signatureStatement({ signer: d.signer, relation: d.relation, patient: doc.patient.fullName, title: doc.title, issuedAt: formatDateTime(doc.issuedAt) });
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || null;
  const code = documentCode(doc.id);
  const loc = pdfLocation(doc.location);
  const sheet = await renderLetterhead({
    code,
    title: "Folha de assinatura",
    centered: false,
    body: statement,
    place: loc?.city ?? "",
    dateText: longDate(now),
    professional: prof.pdf,
    location: loc,
    patientSigner: d.signer,
    patientSignatureImage: { data: png, format: "png" },
    quote: {
      options: [],
      facts: [
        { label: "Documento assinado", value: `${doc.title} (código ${code})` },
        { label: "Paciente", value: doc.patient.fullName },
        { label: "Quem assinou", value: `${d.signer} (${d.relation.toLowerCase()})` },
        { label: "Data e hora", value: `${formatDateTime(now)} (horário de Brasília)` },
        { label: "Assinatura colhida por", value: user.name },
        { label: "Forma", value: "assinatura eletrônica simples, feita na tela, sem certificado digital ICP-Brasil" },
        { label: "SHA-256 do PDF assinado", value: sha256.replace(/(.{32})/, "$1 ") },
      ],
    },
  });
  const saved = await saveFile(user.clinicId, sheet, "pdf");
  const signature: ScreenSignature = { method: "SCREEN", signer: d.signer, relation: d.relation, at: now.toISOString(), statement, documentSha256: sha256, sheetSha256: saved.sha256, collectedBy: user.name, ip, userAgent: h.get("user-agent")?.slice(0, 300) ?? null };

  const ok = await db.$transaction(async (tx) => {
    // Só assina se ninguém assinou ou anulou nesse meio-tempo
    const { count } = await tx.document.updateMany({ where: { id: doc.id, status: "ISSUED" }, data: { status: "SIGNED", signedAt: now, signature } });
    if (!count) return false;
    const file = await tx.storedFile.create({
      data: {
        clinicId: user.clinicId,
        patientId: doc.patientId,
        kind: "GENERATED_PDF",
        originalName: `Folha de assinatura - ${doc.title} - ${doc.patient.fullName}.pdf`.replace(/[\\/:*?"<>|]/g, ""),
        mimeType: "application/pdf",
        size: saved.size,
        storageKey: saved.storageKey,
        sha256: saved.sha256,
        uploadedById: user.id,
      },
    });
    await tx.document.update({ where: { id: doc.id }, data: { signatureFileId: file.id } });
    await audit(user, "document.sign_screen", "Document", doc.id, { before: { status: "ISSUED" }, after: { status: "SIGNED", signer: d.signer, relation: d.relation, documentSha256: sha256, sheetSha256: saved.sha256 } }, tx);
    return true;
  });
  if (!ok) return { error: "Este documento mudou de situação enquanto era assinado. Volte e confira." };
  revalidatePath(`/pacientes/${doc.patientId}`, "layout");
  return { ok: true, message: "Assinatura registrada." };
}

const templateSchema = z.object({
  id: z.string().optional(),
  type: z.string().refine((v) => isDocKind(v) && DOC_META[v].layout === "letterhead", { error: "Tipo inválido." }),
  name: z.string().trim().min(2, { error: "Dê um nome ao modelo." }).max(80),
  body: z.string().trim().min(5, { error: "Escreva o texto do modelo." }).max(12000),
  isDefault: z.boolean(),
});

export async function saveTemplateAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("documents.issue");
  const parsed = templateSchema.safeParse({
    id: (form.get("id") as string) || undefined,
    type: form.get("type"),
    name: form.get("name"),
    body: form.get("body"),
    isDefault: form.get("isDefault") === "on",
  });
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const d = parsed.data;
  const type = d.type as keyof typeof DOC_META;
  let savedId = d.id;
  await db.$transaction(async (tx) => {
    if (d.isDefault) await tx.documentTemplate.updateMany({ where: { clinicId: user.clinicId, type: type as never, isDefault: true }, data: { isDefault: false } });
    if (d.id) {
      const before = await tx.documentTemplate.findFirst({ where: { id: d.id, clinicId: user.clinicId } });
      if (!before) throw new Error("Modelo não encontrado");
      await tx.documentTemplate.update({ where: { id: d.id }, data: { name: d.name, body: d.body, isDefault: d.isDefault, type: type as never } });
      await audit(user, "template.update", "DocumentTemplate", d.id, { before: { name: before.name, body: before.body }, after: { name: d.name, body: d.body } }, tx);
    } else {
      const t = await tx.documentTemplate.create({ data: { clinicId: user.clinicId, type: type as never, name: d.name, body: d.body, isDefault: d.isDefault } });
      savedId = t.id;
      await audit(user, "template.create", "DocumentTemplate", t.id, { after: { name: d.name, type } }, tx);
    }
  });
  revalidatePath("/documentos/modelos");
  if (!d.id) redirect(`/documentos/modelos?editar=${savedId}&salvo=1`);
  return { ok: true, message: "Modelo salvo." };
}

export async function deleteTemplateAction(form: FormData) {
  const user = await requireUser("documents.issue");
  const id = String(form.get("id") ?? "");
  const t = await db.documentTemplate.findFirst({ where: { id, clinicId: user.clinicId } });
  if (!t) return;
  await db.$transaction(async (tx) => {
    await tx.documentTemplate.delete({ where: { id } });
    // o texto fica no log de auditoria: excluir um modelo não apaga documentos já emitidos
    await audit(user, "template.delete", "DocumentTemplate", id, { before: { name: t.name, type: t.type, body: t.body } }, tx);
  });
  revalidatePath("/documentos/modelos");
  redirect("/documentos/modelos");
}
