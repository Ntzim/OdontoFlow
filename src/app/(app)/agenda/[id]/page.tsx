import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, CalendarPlus, Wallet, ClipboardPen, FileSignature, MapPin, MessageCircle, Pencil, Stethoscope, UserRound, Zap } from "lucide-react";
import { WhatsApp } from "@/components/icons";
import { requireUser } from "@/server/auth";
import { MESSAGE_ERROR, type MessageError } from "@/server/messages";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { formatDateTime, formatPhone } from "@/lib/format";
import { APPT_STATUS, NEXT_STATUS, dateToLocal, dayLabel, type ApptStatus } from "@/lib/agenda";
import { Alert, Avatar, Badge, LinkButton, PageHeader, Panel, PanelHeader, buttonClass } from "@/components/ui";
import { StatusActions } from "@/components/agenda/status-actions";
import { AppointmentForm } from "@/components/agenda/appointment-form";

export const metadata: Metadata = { title: "Consulta" };

export default async function AppointmentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ editar?: string; salvo?: string; semwhats?: string }> }) {
  const user = await requireUser("schedule.read");
  const { id } = await params;
  const sp = await searchParams;
  const a = await db.appointment.findFirst({
    where: { id, clinicId: user.clinicId },
    include: {
      patient: { select: { id: true, fullName: true, socialName: true, whatsapp: true, phone: true, recordNumber: true } },
      procedure: { select: { id: true, name: true } },
      location: { select: { id: true, name: true, street: true, number: true, city: true } },
      professional: { select: { displayName: true } },
      treatmentPlan: { select: { id: true, title: true } },
    },
  });
  if (!a) notFound();
  const s = dateToLocal(a.startAt);
  const e = dateToLocal(a.endAt);
  const status = a.status as ApptStatus;
  const canWrite = can(user.role, "schedule.write");
  const name = a.patient.socialName ?? a.patient.fullName;
  const templates = canWrite ? await db.messageTemplate.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { name: "asc" }, select: { key: true, name: true } }) : [];
  const editable = canWrite && !["COMPLETED", "CANCELLED", "NO_SHOW"].includes(status);

  if (sp.editar && editable) {
    const [procedures, locations] = await Promise.all([
      db.procedure.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, durationMin: true } }),
      db.location.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: [{ isDefault: "desc" }, { name: "asc" }], select: { id: true, name: true } }),
    ]);
    return (
      <>
        <PageHeader title="Remarcar ou editar consulta" subtitle={name} actions={<LinkButton href={`/agenda/${id}`} variant="fantasma" icon={ArrowLeft}>Voltar</LinkButton>} />
        <Panel>
          <AppointmentForm
            defaults={{ id: a.id, patient: { id: a.patient.id, name: a.patient.fullName }, procedureId: a.procedure?.id, locationId: a.location?.id, treatmentPlanId: a.treatmentPlan?.id, day: s.day, time: s.time, duration: Math.round((a.endAt.getTime() - a.startAt.getTime()) / 60000), title: a.title ?? undefined, notes: a.notes ?? undefined, isFitIn: a.isFitIn }}
            procedures={procedures}
            locations={locations}
          />
        </Panel>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={a.procedure?.name ?? a.title ?? "Consulta"}
        subtitle={<span className="first-letter:uppercase">{dayLabel(s.day)} · <span className="num">{s.time}–{e.time}</span></span>}
        actions={<LinkButton href={`/agenda?data=${s.day}`} variant="fantasma" icon={ArrowLeft}>Agenda do dia</LinkButton>}
      />
      {sp.salvo && <div className="mb-4"><Alert tone="ok">Consulta salva.</Alert></div>}
      {sp.semwhats && <div className="mb-4"><Alert tone="aviso">{MESSAGE_ERROR[sp.semwhats as MessageError] ?? MESSAGE_ERROR.telefone}</Alert></div>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Panel>
            <PanelHeader icon={CalendarClock} title="Situação" action={<Badge tone={APPT_STATUS[status].tone}>{APPT_STATUS[status].label}</Badge>} />
            {a.isFitIn && <p className="mb-3 inline-flex items-center gap-1.5 text-apoio text-tinta-2"><Zap size={14} className="text-aviso" /> Encaixe</p>}
            {status === "CANCELLED" && <p className="mb-3 text-corpo text-tinta-2">Cancelada em {formatDateTime(a.cancelledAt)}. Motivo: {a.cancelReason}</p>}
            {a.confirmedAt && status !== "CANCELLED" && <p className="mb-3 text-apoio text-tinta-3">Presença confirmada em {formatDateTime(a.confirmedAt)}.</p>}
            {a.arrivedAt && status !== "CANCELLED" && <p className="mb-3 text-apoio text-tinta-2">Chegou em {formatDateTime(a.arrivedAt)}.</p>}
            {canWrite ? <StatusActions id={a.id} status={status} next={NEXT_STATUS[status]} /> : null}
            {editable && <div className="mt-4 border-t border-linha pt-4"><LinkButton href={`/agenda/${a.id}?editar=1`} size="sm" icon={Pencil}>Remarcar / editar</LinkButton></div>}
          </Panel>
          <Panel>
            <PanelHeader icon={Stethoscope} title="Atendimento" subtitle="Atalhos para o prontuário deste paciente." />
            <div className="flex flex-wrap gap-2">
              {can(user.role, "clinical.write") && <LinkButton href={`/pacientes/${a.patient.id}/prontuario?nova=1&consulta=${a.id}#nova-evolucao`} size="sm" icon={ClipboardPen} variant={status === "IN_PROGRESS" ? "primario" : "suave"}>Registrar evolução</LinkButton>}
              {can(user.role, "clinical.read") && <LinkButton href={`/pacientes/${a.patient.id}/odontograma`} size="sm">Odontograma</LinkButton>}
              {can(user.role, "documents.issue") && (
                <>
                  <LinkButton href={`/documentos/novo?paciente=${a.patient.id}&tipo=ATTENDANCE`} size="sm" icon={FileSignature}>Declaração de comparecimento</LinkButton>
                  <LinkButton href={`/documentos/novo?paciente=${a.patient.id}&tipo=CERTIFICATE`} size="sm" icon={FileSignature}>Atestado</LinkButton>
                </>
              )}
            </div>
            {status === "COMPLETED" && (
              <div className="mt-4 rounded-2xl bg-rebaixo p-4">
                <p className="text-corpo font-medium text-tinta-1">Próximos passos</p>
                <p className="mb-3 text-apoio text-tinta-3">A consulta foi concluída. Se precisar:</p>
                <div className="flex flex-wrap gap-2">
                  {can(user.role, "finance.write") && <LinkButton href={`/financeiro/receber/nova?paciente=${a.patient.id}`} size="sm" icon={Wallet}>Lançar cobrança</LinkButton>}
                  {canWrite && <LinkButton href={`/agenda/nova?paciente=${a.patient.id}`} size="sm" icon={CalendarPlus}>Marcar retorno</LinkButton>}
                </div>
              </div>
            )}
            {a.notes && <p className="mt-4 rounded-xl bg-rebaixo p-3 text-corpo whitespace-pre-line">{a.notes}</p>}
          </Panel>
        </div>
        <div className="space-y-4">
          <Panel>
            <Link href={`/pacientes/${a.patient.id}`} className="flex items-center gap-3">
              <Avatar name={name} size={44} />
              <span><span className="block text-titulo hover:underline">{name}</span><span className="num text-apoio text-tinta-3">Prontuário nº {a.patient.recordNumber}</span></span>
            </Link>
            <dl className="mt-4 space-y-2 text-corpo">
              <div className="flex gap-2"><UserRound size={15} className="mt-0.5 text-tinta-3" /><dd>{a.professional?.displayName ?? "—"}</dd></div>
              {a.location && <div className="flex gap-2"><MapPin size={15} className="mt-0.5 text-tinta-3" /><dd>{a.location.name} · {a.location.street}{a.location.number ? `, ${a.location.number}` : ""}, {a.location.city}</dd></div>}
              {(a.patient.whatsapp || a.patient.phone) && <div className="flex gap-2"><MessageCircle size={15} className="mt-0.5 text-tinta-3" /><dd className="num">{formatPhone(a.patient.whatsapp || a.patient.phone)}</dd></div>}
              {a.treatmentPlan && <div className="flex gap-2"><ClipboardPen size={15} className="mt-0.5 text-tinta-3" /><dd><Link className="text-marca hover:underline" href={`/tratamentos/${a.treatmentPlan.id}`}>{a.treatmentPlan.title}</Link></dd></div>}
            </dl>
          </Panel>
          {canWrite && templates.length > 0 && status !== "CANCELLED" && (
            <Panel>
              <PanelHeader icon={WhatsApp} title="Mensagem pelo WhatsApp" subtitle="Abre o WhatsApp com o texto pronto. Nada é enviado sem você." />
              <div className="flex flex-col gap-2">
                {templates.map((t) => (
                  <a key={t.key} href={`/api/agenda/${a.id}/whatsapp?modelo=${t.key}`} target="_blank" rel="noopener" className={buttonClass("secundario", "sm", "h-auto min-h-9 w-full justify-start py-1.5 text-left whitespace-normal")}>{t.name}</a>
                ))}
              </div>
              <p className="mt-2 text-legenda text-tinta-3">Cada mensagem preparada fica no histórico de comunicação do paciente.</p>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
