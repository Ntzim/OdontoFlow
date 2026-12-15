import Link from "next/link";
import { FileText, FilePlus2, Printer, FileSignature, ScrollText, ClipboardPen, Pill } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { formatDateTime } from "@/lib/format";
import { DOC_META, docStatus, type DocKind } from "@/lib/documents";
import { Badge, EmptyState, LinkButton, Panel, PanelHeader, Table, Td, Th } from "@/components/ui";

const QUICK: { kind: DocKind; icon: typeof FileText }[] = [
  { kind: "CERTIFICATE", icon: FileSignature },
  { kind: "PRESCRIPTION", icon: Pill },
  { kind: "ATTENDANCE", icon: ClipboardPen },
  { kind: "CHART", icon: Printer },
  { kind: "CONTRACT", icon: ScrollText },
  { kind: "CONSENT_TCLE", icon: ScrollText },
];

export default async function PatientDocumentsPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("documents.read");
  const { id } = await params;
  const docs = await db.document.findMany({
    where: { patientId: id, clinicId: user.clinicId },
    orderBy: { issuedAt: "desc" },
    select: { id: true, type: true, title: true, status: true, issuedAt: true, voidReason: true },
  });
  const canIssue = can(user.role, "documents.issue");

  return (
    <div className="space-y-4">
      {canIssue && (
        <Panel>
          <PanelHeader icon={FilePlus2} title="Emitir" subtitle="O texto vem preenchido com os dados do cadastro; revise antes de emitir." action={<LinkButton href={`/documentos/novo?paciente=${id}`} size="sm">Todos os tipos</LinkButton>} />
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {QUICK.map(({ kind, icon: Icon }) => (
              <Link key={kind} href={`/documentos/novo?paciente=${id}&tipo=${kind}`} className="flex items-center gap-3 rounded-2xl border border-linha p-3 hover:border-linha-forte hover:shadow-card">
                <span className="grid size-9 place-items-center rounded-full bg-acao-suave text-acao"><Icon size={16} aria-hidden /></span>
                <span className="text-corpo">{DOC_META[kind].label}</span>
              </Link>
            ))}
          </div>
        </Panel>
      )}
      <Panel>
        <PanelHeader icon={FileText} title="Documentos emitidos" subtitle="Anulados continuam na lista, com o motivo." />
        {docs.length === 0 ? (
          <EmptyState icon={FileText} title="Nenhum documento emitido para este paciente" />
        ) : (
          <Table cards main={1}>
            <thead><tr><Th>Emitido em</Th><Th>Documento</Th><Th>Situação</Th></tr></thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d.id} className="hover:bg-hover">
                  <Td className="num whitespace-nowrap text-tinta-2">{formatDateTime(d.issuedAt)}</Td>
                  <Td>
                    <Link href={`/documentos/${d.id}`} className="text-tinta-1 hover:underline">{d.title}</Link>
                    <span className="block text-legenda text-tinta-3">{DOC_META[d.type as DocKind]?.label}{d.voidReason ? ` · anulado: ${d.voidReason}` : ""}</span>
                  </Td>
                  <Td><Badge tone={docStatus(d).tone}>{docStatus(d).label}</Badge></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </div>
  );
}
