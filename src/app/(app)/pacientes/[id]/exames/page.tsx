import type { Metadata } from "next";
import Link from "next/link";
import { FilePlus2, ImageIcon } from "lucide-react";
import { requireUser } from "@/server/auth";
import { getPatient } from "@/server/patients";
import { plural } from "@/lib/format";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { todayLocal } from "@/lib/agenda";
import { CLINICAL_KINDS } from "@/lib/files";
import { EmptyState, LinkButton, Panel, PanelHeader } from "@/components/ui";
import { FileGrid } from "@/components/files/file-grid";
import { UploadForm } from "@/components/files/forms";

export const metadata: Metadata = { title: "Exames do paciente" };

export default async function PatientFiles({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser("clinical.read");
  await getPatient(user, id);
  const all = await db.storedFile.findMany({ where: { clinicId: user.clinicId, patientId: id, kind: { in: CLINICAL_KINDS } }, orderBy: [{ takenAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }] });
  const files = all.filter((f) => !f.archivedAt);
  const archived = all.length - files.length;
  const canWrite = can(user.role, "files.write");
  return (
    <div className={canWrite ? "grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]" : ""}>
      <Panel className="min-w-0">
        <PanelHeader
          icon={ImageIcon}
          title="Exames e imagens"
          subtitle={files.length ? plural(files.length, "arquivo", "arquivos") : undefined}
          action={files.length > 0 && can(user.role, "documents.issue") ? <LinkButton href={`/documentos/novo?paciente=${id}&tipo=EXAM_REGISTRY`} size="sm" icon={FilePlus2}>Registro em PDF</LinkButton> : undefined}
        />
        {files.length === 0 ? <EmptyState icon={ImageIcon} title="Nenhum exame anexado">Radiografias, fotos e laudos ficam organizados por data.</EmptyState> : <FileGrid files={files} />}
        {archived > 0 && <p className="mt-4 text-apoio"><Link href="/exames?arquivados=1" className="text-marca hover:underline">{archived} arquivado(s)</Link></p>}
      </Panel>
      {canWrite && <aside><Panel><PanelHeader title="Anexar exame" /><UploadForm patientId={id} today={todayLocal()} /></Panel></aside>}
    </div>
  );
}
