import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { isDay, todayLocal } from "@/lib/agenda";
import { LinkButton, PageHeader, Panel } from "@/components/ui";
import { AppointmentForm } from "@/components/agenda/appointment-form";

export const metadata: Metadata = { title: "Nova consulta" };

export default async function NewAppointmentPage({ searchParams }: { searchParams: Promise<{ data?: string; hora?: string; paciente?: string; plano?: string; procedimento?: string }> }) {
  const user = await requireUser("schedule.write");
  const sp = await searchParams;
  const [procedures, locations, patient, plan] = await Promise.all([
    db.procedure.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, durationMin: true } }),
    db.location.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: [{ isDefault: "desc" }, { name: "asc" }], select: { id: true, name: true } }),
    sp.paciente ? db.patient.findFirst({ where: { id: sp.paciente, clinicId: user.clinicId }, select: { id: true, fullName: true } }) : null,
    sp.plano ? db.treatmentPlan.findFirst({ where: { id: sp.plano, clinicId: user.clinicId }, select: { id: true, title: true } }) : null,
  ]);
  const procedure = procedures.find((p) => p.id === sp.procedimento);
  const day = isDay(sp.data) ? sp.data : todayLocal();
  return (
    <>
      <PageHeader title="Nova consulta" subtitle={plan ? `Sessão do plano “${plan.title}”` : undefined} actions={<LinkButton href={`/agenda?data=${day}`} variant="fantasma" icon={ArrowLeft}>Agenda</LinkButton>} />
      <Panel>
        <AppointmentForm
          defaults={{
            patient: patient ? { id: patient.id, name: patient.fullName } : null,
            day,
            time: sp.hora && /^\d{2}:\d{2}$/.test(sp.hora) ? sp.hora : "08:00",
            duration: procedure?.durationMin ?? 60,
            procedureId: procedure?.id,
            treatmentPlanId: plan?.id,
          }}
          procedures={procedures}
          locations={locations}
        />
      </Panel>
    </>
  );
}
