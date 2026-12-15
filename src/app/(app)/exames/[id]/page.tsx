import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, ExternalLink, FileArchive, History } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { todayLocal } from "@/lib/agenda";
import { describeAction } from "@/lib/audit-labels";
import { CLINICAL_KINDS, FILE_KIND_LABEL, fmtSize, isImage, isViewable } from "@/lib/files";
import { formatDateOnly, formatDateTime, toDateInput } from "@/lib/format";
import { Alert, LinkButton, PageHeader, Panel, PanelHeader, buttonClass } from "@/components/ui";
import { ArchiveFile, FileDetailsForm } from "@/components/files/forms";

export const metadata: Metadata = { title: "Exame" };

export default async function FilePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("clinical.read");
  const { id } = await params;
  const f = await db.storedFile.findFirst({ where: { id, clinicId: user.clinicId, kind: { in: CLINICAL_KINDS } }, include: { patient: { select: { id: true, fullName: true, recordNumber: true } } } });
  if (!f?.patient) notFound();
  const history = await db.auditLog.findMany({ where: { clinicId: user.clinicId, entity: "StoredFile", entityId: id }, orderBy: { createdAt: "desc" }, take: 20, include: { user: { select: { name: true } } } });
  const url = `/api/arquivos/${f.id}`;
  return (
    <>
      <PageHeader
        title={FILE_KIND_LABEL[f.kind]}
        subtitle={<><Link href={`/pacientes/${f.patient.id}/exames`} className="hover:underline">{f.patient.fullName}</Link> · prontuário nº {f.patient.recordNumber}{f.takenAt ? ` · exame de ${formatDateOnly(f.takenAt)}` : ""}</>}
        actions={<LinkButton href={`/pacientes/${f.patient.id}/exames`} variant="fantasma" icon={ArrowLeft}>Exames do paciente</LinkButton>}
      />
      {f.archivedAt && <div className="mb-4"><Alert tone="aviso">Arquivado em {formatDateTime(f.archivedAt)}. O original continua guardado e pode ser restaurado.</Alert></div>}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Panel className="min-w-0 p-3 sm:p-4">
          {isImage(f.mimeType) ? (
            <a href={url} target="_blank" rel="noopener" title="Abrir no tamanho original">
              {/* eslint-disable-next-line @next/next/no-img-element -- arquivo privado: o otimizador do Next não tem a sessão */}
              <img src={url} alt={`${FILE_KIND_LABEL[f.kind]} de ${f.patient.fullName}`} className="mx-auto max-h-[78vh] rounded-2xl object-contain" />
            </a>
          ) : f.mimeType === "application/pdf" ? (
            <iframe src={url} title={f.originalName} className="h-[78vh] w-full rounded-2xl border border-linha bg-rebaixo" />
          ) : (
            <div className="flex flex-col items-center gap-3 py-20 text-center text-corpo text-tinta-3"><FileArchive size={40} strokeWidth={1.4} aria-hidden /> Este formato não abre no navegador. Baixe para ver no programa próprio.</div>
          )}
        </Panel>
        <aside className="space-y-5">
          <Panel>
            <PanelHeader title={<span className="break-all">{f.originalName}</span>} subtitle={`${fmtSize(f.size)} · anexado em ${formatDateTime(f.createdAt)}`} />
            <div className="flex flex-wrap gap-2">
              {isViewable(f.mimeType) && <a href={url} target="_blank" rel="noopener" className={buttonClass("secundario", "sm")}><ExternalLink size={14} aria-hidden /> Tamanho original</a>}
              <a href={`${url}?baixar=1`} className={buttonClass("primario", "sm")}><Download size={14} aria-hidden /> Baixar</a>
            </div>
            <p className="num mt-4 break-all text-legenda text-tinta-3">SHA-256 {f.sha256}</p>
            {f.notes && !can(user.role, "files.write") && <p className="mt-3 whitespace-pre-line text-corpo">{f.notes}</p>}
          </Panel>
          {can(user.role, "files.write") && (
            <Panel>
              <PanelHeader title="Dados do exame" />
              <FileDetailsForm today={todayLocal()} f={{ id: f.id, kind: f.kind, takenAt: toDateInput(f.takenAt), notes: f.notes ?? "" }} />
              <div className="mt-5 border-t border-linha pt-4"><ArchiveFile id={f.id} archived={!!f.archivedAt} /></div>
            </Panel>
          )}
          <Panel>
            <PanelHeader icon={History} title="Histórico do anexo" />
            <ul className="space-y-2 text-apoio">{history.map((h) => <li key={h.id}>{describeAction(h.action)}<span className="block text-legenda text-tinta-3">{formatDateTime(h.createdAt)} · {h.user?.name ?? "Sistema"}</span></li>)}</ul>
          </Panel>
        </aside>
      </div>
    </>
  );
}
