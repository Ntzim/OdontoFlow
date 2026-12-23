import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, ExternalLink, FileSignature, Fingerprint, CheckCircle2, PenLine, FilePlus2 } from "lucide-react";
import { WhatsApp } from "@/components/icons";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { formatDateTime, onlyDigits } from "@/lib/format";
import { DOC_META, docStatus, needsSignature, type ScreenSignature } from "@/lib/documents";
import { documentCode } from "@/server/documents";
import { Alert, Badge, LinkButton, PageHeader, Panel, PanelHeader, buttonClass } from "@/components/ui";
import { VoidForm } from "@/components/documents/void-form";
import { markSignedAction } from "@/server/actions/documents";

export const metadata: Metadata = { title: "Documento" };

export default async function DocumentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ emitido?: string }> }) {
  const user = await requireUser("documents.read");
  const { id } = await params;
  const sp = await searchParams;
  const doc = await db.document.findFirst({
    where: { id, clinicId: user.clinicId },
    include: {
      patient: { select: { id: true, fullName: true, recordNumber: true, whatsapp: true, phone: true, guardians: { select: { phone: true }, take: 1 } } },
      professional: { select: { displayName: true, cro: true, croUf: true } },
      location: { select: { name: true, city: true } },
      file: { select: { id: true, sha256: true, size: true, originalName: true } },
      signatureFile: { select: { id: true } },
    },
  });
  if (!doc) notFound();
  const issuer = doc.issuedById ? await db.user.findFirst({ where: { id: doc.issuedById, clinicId: user.clinicId }, select: { name: true } }) : null;
  const meta = DOC_META[doc.type as keyof typeof DOC_META];
  const signature = doc.signature as ScreenSignature | null;
  const canIssue = can(user.role, "documents.issue");
  const fileUrl = doc.file ? `/api/arquivos/${doc.file.id}` : null;
  const phone = onlyDigits(doc.patient.whatsapp || doc.patient.phone || doc.patient.guardians[0]?.phone);
  const share = phone
    ? `https://wa.me/55${phone}?text=${encodeURIComponent(`Olá, ${doc.patient.fullName.split(" ")[0]}! Segue o documento "${doc.title}" emitido em ${formatDateTime(doc.issuedAt)}. Vou anexar o PDF nesta conversa.`)}`
    : null;

  const row = (label: string, value: React.ReactNode) => (
    <div className="flex justify-between gap-4 border-b border-dashed border-linha py-2 text-corpo last:border-0">
      <dt className="text-tinta-3">{label}</dt>
      <dd className="text-right text-tinta-1">{value}</dd>
    </div>
  );

  return (
    <>
      <PageHeader
        title={doc.title}
        subtitle={<>{meta?.label ?? doc.type} · <Link href={`/pacientes/${doc.patient.id}/documentos`} className="hover:underline">{doc.patient.fullName}</Link> · prontuário nº {doc.patient.recordNumber}</>}
        actions={<LinkButton href={`/pacientes/${doc.patient.id}/documentos`} variant="fantasma" icon={ArrowLeft}>Documentos do paciente</LinkButton>}
      />
      {sp.emitido && doc.status !== "VOIDED" && <div className="mb-4"><Alert tone="ok"><span className="inline-flex items-center gap-2"><CheckCircle2 size={16} aria-hidden /> Documento emitido e guardado no prontuário.</span></Alert></div>}
      {doc.status === "VOIDED" && (
        <div className="mb-4"><Alert tone="erro">Documento anulado em {formatDateTime(doc.voidedAt)}. Motivo: {doc.voidReason}</Alert></div>
      )}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel className="p-2 sm:p-3">
          {fileUrl ? (
            <iframe src={fileUrl} title={`PDF: ${doc.title}`} className="h-[78vh] w-full rounded-2xl border border-linha bg-rebaixo" />
          ) : (
            <p className="p-6 text-tinta-3">Arquivo não encontrado.</p>
          )}
        </Panel>
        <div className="space-y-4">
          <Panel>
            <PanelHeader icon={FileSignature} title="Situação" action={<Badge tone={docStatus(doc).tone}>{docStatus(doc).label}</Badge>} />
            <dl>
              {row("Emitido em", formatDateTime(doc.issuedAt))}
              {row("Emitido por", issuer?.name ?? "—")}
              {row("Profissional", doc.professional ? `${doc.professional.displayName} (CRO-${doc.professional.croUf} ${doc.professional.cro})` : "—")}
              {doc.location && row("Local", `${doc.location.name}, ${doc.location.city}`)}
              {doc.signedAt && row(signature ? "Assinado na tela" : "Assinatura registrada", formatDateTime(doc.signedAt))}
              {signature && row("Quem assinou", `${signature.signer} (${signature.relation.toLowerCase()})`)}
              {row("Código no rodapé", <span className="num">{documentCode(doc.id)}</span>)}
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              {fileUrl && (
                <>
                  <a href={fileUrl} target="_blank" rel="noopener" className={buttonClass("secundario", "sm")}><ExternalLink size={14} aria-hidden /> Abrir</a>
                  <a href={`${fileUrl}?baixar=1`} className={buttonClass("primario", "sm")}><Download size={14} aria-hidden /> Baixar PDF</a>
                </>
              )}
              {doc.signatureFile && (
                <a href={`/api/arquivos/${doc.signatureFile.id}`} target="_blank" rel="noopener" className={buttonClass("secundario", "sm")}><FileSignature size={14} aria-hidden /> Folha de assinatura</a>
              )}
              {share && doc.status !== "VOIDED" && (
                <a href={share} target="_blank" rel="noopener" className={buttonClass("suave", "sm")}><WhatsApp size={14} aria-hidden /> WhatsApp</a>
              )}
            </div>
            {share && doc.status !== "VOIDED" && <p className="mt-2 text-legenda text-tinta-3">O WhatsApp abre com a mensagem pronta; nada é enviado sem você. Anexe o PDF baixado.</p>}
          </Panel>

          {doc.file && (
            <Panel>
              <PanelHeader icon={Fingerprint} title="Integridade" subtitle="Impressão digital do arquivo emitido. Qualquer alteração no PDF muda esse código." />
              <p className="num break-all rounded-xl bg-rebaixo p-3 text-legenda text-tinta-2">{doc.file.sha256}</p>
              <p className="mt-2 text-legenda text-tinta-3">SHA-256 · {(doc.file.size / 1024).toFixed(0)} KB</p>
            </Panel>
          )}

          {canIssue && doc.status !== "VOIDED" && (
            <Panel>
              <PanelHeader title="Ações" />
              <div className="space-y-3">
                {doc.status === "ISSUED" && needsSignature(doc.type) && (
                  <div>
                    <LinkButton href={`/documentos/${doc.id}/assinar`} size="sm" variant="primario" icon={PenLine}>Assinar na tela</LinkButton>
                    <p className="mt-1 text-legenda text-tinta-3">O paciente lê e assina neste dispositivo. É uma assinatura eletrônica simples, sem certificado ICP-Brasil.</p>
                  </div>
                )}
                {doc.status === "ISSUED" && (
                  <form action={markSignedAction}>
                    <input type="hidden" name="id" value={doc.id} />
                    <button className={buttonClass("secundario", "sm")}><FileSignature size={14} aria-hidden /> Registrar que foi assinado</button>
                    <p className="mt-1 text-legenda text-tinta-3">Use depois de colher a assinatura no papel.</p>
                  </form>
                )}
                {doc.type === "QUOTE" && doc.treatmentPlanId ? (
                  <LinkButton href={`/tratamentos/${doc.treatmentPlanId}`} size="sm" icon={FilePlus2}>Abrir o plano de tratamento</LinkButton>
                ) : (
                  <LinkButton href={`/documentos/novo?paciente=${doc.patient.id}&tipo=${doc.type}`} size="sm" icon={FilePlus2}>Emitir outro do mesmo tipo</LinkButton>
                )}
                <VoidForm id={doc.id} />
              </div>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
