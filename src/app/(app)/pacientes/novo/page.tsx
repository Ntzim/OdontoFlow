import type { Metadata } from "next";
import { requireUser } from "@/server/auth";
import { createPatientAction } from "@/server/actions/patients";
import { PageHeader, Panel } from "@/components/ui";
import { PatientForm } from "@/components/patients/patient-form";

export const metadata: Metadata = { title: "Novo paciente" };

export default async function NewPatientPage() {
  await requireUser("patients.write");
  return (
    <>
      <PageHeader title="Novo paciente" hint="O número do prontuário é gerado ao salvar." />
      <Panel>
        <PatientForm action={createPatientAction} defaults={{ status: "ACTIVE", nationality: "Brasileira" }} guardians={[]} mode="create" />
      </Panel>
    </>
  );
}
