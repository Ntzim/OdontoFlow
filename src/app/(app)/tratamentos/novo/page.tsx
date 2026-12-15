import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { LinkButton, PageHeader, Panel } from "@/components/ui";
import { NewPlanForm } from "@/components/treatment/plan-forms";

export const metadata: Metadata = { title: "Novo plano de tratamento" };

export default async function NewPlanPage({ searchParams }: { searchParams: Promise<{ paciente?: string }> }) {
  const user = await requireUser("treatment.write");
  const sp = await searchParams;
  const patient = sp.paciente ? await db.patient.findFirst({ where: { id: sp.paciente, clinicId: user.clinicId }, select: { id: true, fullName: true } }) : null;
  return (
    <>
      <PageHeader
        title="Novo plano de tratamento"
        hint="Depois de criar, monte as opções (até 3), com os procedimentos e valores."
        actions={<LinkButton href={patient ? `/pacientes/${patient.id}/tratamentos` : "/tratamentos"} variant="fantasma" icon={ArrowLeft}>Voltar</LinkButton>}
      />
      <Panel className="max-w-2xl">
        <NewPlanForm patient={patient ? { id: patient.id, name: patient.fullName } : null} />
      </Panel>
    </>
  );
}
