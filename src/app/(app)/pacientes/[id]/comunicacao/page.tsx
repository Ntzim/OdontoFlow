import type { Metadata } from "next";
import { MessagesSquare } from "lucide-react";
import { WhatsApp } from "@/components/icons";
import { requireUser } from "@/server/auth";
import { getPatient } from "@/server/patients";
import { MESSAGE_ERROR, whatsappRevoked, type MessageError } from "@/server/messages";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { formatDateTime } from "@/lib/format";
import { CHANNEL_LABEL, needsAppointment, whatsappNumber } from "@/lib/messages";
import { Alert, Badge, EmptyState, Panel, PanelHeader, buttonClass } from "@/components/ui";
import { ContactForm } from "@/components/messages/forms";

export const metadata: Metadata = { title: "Comunicação" };

export default async function PatientMessages({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { id } = await params;
  const { erro } = await searchParams;
  const user = await requireUser("patients.read");
  const p = await getPatient(user, id);
  const canWrite = can(user.role, "patients.write");
  const [items, templates, revoked, users] = await Promise.all([
    db.communication.findMany({ where: { clinicId: user.clinicId, patientId: id }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.messageTemplate.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { createdAt: "asc" } }),
    whatsappRevoked(id),
    db.user.findMany({ where: { clinicId: user.clinicId }, select: { id: true, name: true } }),
  ]);
  const usable = templates.filter((t) => !needsAppointment(t.body));
  const problem = revoked ? MESSAGE_ERROR.revogado : !whatsappNumber(p.whatsapp, p.phone) ? MESSAGE_ERROR.telefone : null;
  return (
    <div className={canWrite ? "grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]" : ""}>
      <Panel className="min-w-0">
        <PanelHeader icon={MessagesSquare} title="Histórico de comunicação" subtitle="Mensagens preparadas e contatos registrados" />
        {erro && erro in MESSAGE_ERROR && !problem && <div className="mb-4"><Alert tone="aviso">{MESSAGE_ERROR[erro as MessageError]}</Alert></div>}
        {items.length === 0 ? <EmptyState icon={MessagesSquare} title="Nenhum contato registrado" /> : (
          <ul className="divide-y divide-linha">
            {items.map((c) => (
              <li key={c.id} className="py-3 text-corpo">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={c.channel === "WHATSAPP" ? "ok" : "neutro"}>{CHANNEL_LABEL[c.channel] ?? c.channel}</Badge>
                  <span className="text-tinta-2">{c.subject ? `${c.subject} (texto preparado)` : c.direction === "IN" ? "Paciente procurou" : "Consultório procurou"}</span>
                </div>
                <p className="mt-1.5 whitespace-pre-line">{c.body}</p>
                <p className="mt-1 text-legenda text-tinta-3">{formatDateTime(c.createdAt)} · {users.find((u) => u.id === c.createdById)?.name ?? "Sistema"}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {canWrite && (
        <aside className="space-y-5">
          <Panel>
            <PanelHeader icon={WhatsApp} title="WhatsApp" subtitle="Abre com o texto pronto; você revisa e envia." />
            {problem ? <Alert tone="aviso">{problem}</Alert> : (
              <div className="space-y-2">
                {usable.map((t) => <a key={t.id} href={`/api/pacientes/${id}/whatsapp?modelo=${t.key}`} target="_blank" rel="noopener" className={buttonClass("secundario", "sm", "h-auto min-h-9 w-full justify-start py-1.5 text-left whitespace-normal")}>{t.name}</a>)}
                <p className="text-legenda text-tinta-3">Confirmação e lembrete de consulta ficam na tela de cada consulta.</p>
              </div>
            )}
          </Panel>
          <Panel><PanelHeader title="Registrar contato" /><ContactForm patientId={id} /></Panel>
        </aside>
      )}
    </div>
  );
}
