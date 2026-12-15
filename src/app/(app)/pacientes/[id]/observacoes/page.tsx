import type { Metadata } from "next";
import { StickyNote, ShieldCheck, Download } from "lucide-react";
import { requireUser } from "@/server/auth";
import { getPatient } from "@/server/patients";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { revokeConsentAction } from "@/server/actions/patients";
import { formatDateTime, toDateInput } from "@/lib/format";
import { Badge, Panel, PanelHeader, cx } from "@/components/ui";
import { NotesForm, ConsentForm } from "./forms";

export const metadata: Metadata = { title: "Observações e LGPD" };

export default async function NotesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser("patients.read");
  const p = await getPatient(user, id);
  const canWrite = can(user.role, "patients.write");
  const consents = await db.consent.findMany({ where: { patientId: id }, orderBy: { grantedAt: "desc" } });

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel>
        <PanelHeader icon={StickyNote} title="Observações" subtitle="Anotações administrativas e data de revisão." />
        <NotesForm id={id} notes={p.notes ?? ""} nextReviewAt={toDateInput(p.nextReviewAt)} canWrite={canWrite} />
      </Panel>
      <Panel>
        <PanelHeader
          icon={ShieldCheck}
          title="Privacidade (LGPD)"
          subtitle="Finalidades e bases legais para o uso dos dados deste paciente."
          action={
            can(user.role, "clinical.read") ? (
              <a href={`/api/pacientes/${id}/exportar`} className="inline-flex h-9 pointer-coarse:min-h-11 items-center gap-1.5 rounded-full border border-linha px-3 text-apoio text-tinta-2 hover:bg-hover">
                <Download size={14} aria-hidden /> Exportar dados
              </a>
            ) : undefined
          }
        />
        <ul className="mb-5 space-y-2">
          {consents.map((c) => (
            <li key={c.id} className={cx("rounded-2xl border border-linha p-3", c.revokedAt && "bg-rebaixo")}>
              <div className="flex items-start justify-between gap-3">
                <p className="text-corpo text-tinta-1">{c.purpose}</p>
                {c.revokedAt ? <Badge>Revogado</Badge> : <Badge tone="ok">Vigente</Badge>}
              </div>
              <p className="mt-1 text-apoio text-tinta-3">Base legal: {c.legalBasis}</p>
              <p className="text-legenda text-tinta-3">
                Registrado em {formatDateTime(c.grantedAt)}{c.revokedAt ? ` · revogado em ${formatDateTime(c.revokedAt)}` : ""}{c.notes ? ` · ${c.notes}` : ""}
              </p>
              {canWrite && !c.revokedAt && (
                <form action={revokeConsentAction} className="mt-2">
                  <input type="hidden" name="id" value={c.id} />
                  <button className="rounded-full pointer-coarse:min-h-11 px-2.5 py-1 text-apoio text-erro hover:bg-erro-suave">Registrar revogação</button>
                </form>
              )}
            </li>
          ))}
        </ul>
        {canWrite && <ConsentForm patientId={id} />}
        <p className="mt-4 text-legenda leading-relaxed text-tinta-3">
          O prontuário deve ser guardado mesmo se o paciente revogar consentimentos opcionais (como uso de imagem): a guarda é obrigação legal. A exportação gera um arquivo com todos os dados do paciente, para atender pedidos de acesso e portabilidade.
        </p>
      </Panel>
    </div>
  );
}
