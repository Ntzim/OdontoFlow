import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CalendarPlus } from "lucide-react";
import { can } from "@/lib/permissions";
import { requireUser } from "@/server/auth";
import { getPatient } from "@/server/patients";
import { db } from "@/lib/db";
import { APPT_STATUS } from "@/lib/agenda";
import { formatDate, formatTime } from "@/lib/format";
import { Badge, EmptyState, LinkButton, Panel, PanelHeader, Table, Td, Th } from "@/components/ui";

export const metadata: Metadata = { title: "Consultas" };

export default async function PatientAppointments({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser("schedule.read");
  await getPatient(user, id);
  const appts = await db.appointment.findMany({ where: { patientId: id }, orderBy: { startAt: "desc" }, include: { procedure: { select: { name: true } }, location: { select: { name: true } } } });
  const done = appts.filter((a) => a.status === "COMPLETED").length;
  const missed = appts.filter((a) => a.status === "NO_SHOW").length;
  return (
    <Panel>
      <PanelHeader icon={CalendarDays} title="Histórico de consultas" subtitle={appts.length ? `${appts.length} consultas · ${done} concluídas · ${missed} faltas` : undefined} action={can(user.role, "schedule.write") ? <LinkButton href={`/agenda/nova?paciente=${id}`} size="sm" variant="primario" icon={CalendarPlus}>Marcar consulta</LinkButton> : undefined} />
      {appts.length === 0 ? (
        <EmptyState icon={CalendarDays} title="Nenhuma consulta registrada">As consultas marcadas na agenda aparecem aqui.</EmptyState>
      ) : (
        <Table cards>
          <thead><tr><Th>Data</Th><Th>Horário</Th><Th>Procedimento</Th><Th>Local</Th><Th>Situação</Th></tr></thead>
          <tbody>
            {appts.map((a) => (
              <tr key={a.id}>
                <Td className="num"><Link href={`/agenda/${a.id}`} className="hover:underline">{formatDate(a.startAt, { weekday: "short", day: "2-digit", month: "short", year: "numeric" })}</Link></Td>
                <Td className="num">{formatTime(a.startAt)}–{formatTime(a.endAt)}</Td>
                <Td>{a.procedure?.name ?? a.title ?? "Consulta"}</Td>
                <Td className="text-tinta-2">{a.location?.name ?? "—"}</Td>
                <Td><Badge tone={APPT_STATUS[a.status].tone}>{APPT_STATUS[a.status].label}</Badge></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Panel>
  );
}
