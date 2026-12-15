import type { Metadata } from "next";
import { requireUser } from "@/server/auth";
import { getPatient } from "@/server/patients";
import { updatePatientAction } from "@/server/actions/patients";
import { Panel } from "@/components/ui";
import { PatientForm, type GuardianDraft } from "@/components/patients/patient-form";
import { toDateInput } from "@/lib/format";

export const metadata: Metadata = { title: "Dados pessoais" };

export default async function PatientDataPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser("patients.write");
  const p = await getPatient(user, id);
  const s = (v: string | null) => v ?? "";
  const defaults = {
    id: p.id, status: p.status, fullName: p.fullName, socialName: s(p.socialName), cpf: s(p.cpf), rg: s(p.rg), rgIssuer: s(p.rgIssuer),
    birthDate: toDateInput(p.birthDate), sex: s(p.sex), phone: s(p.phone), whatsapp: s(p.whatsapp), email: s(p.email),
    nationality: s(p.nationality), birthplace: s(p.birthplace), maritalStatus: s(p.maritalStatus), occupation: s(p.occupation),
    zip: s(p.zip), street: s(p.street), number: s(p.number), complement: s(p.complement), district: s(p.district), city: s(p.city), state: s(p.state),
    workAddress: s(p.workAddress), insurance: s(p.insurance), insuranceNumber: s(p.insuranceNumber), referredBy: s(p.referredBy), source: s(p.source),
    previousDentist: s(p.previousDentist), firstVisitAt: toDateInput(p.firstVisitAt), nextReviewAt: toDateInput(p.nextReviewAt), notes: s(p.notes),
  };
  const guardians: GuardianDraft[] = p.guardians.map((g) => ({
    id: g.id, key: g.id, name: g.name, cpf: s(g.cpf), rg: s(g.rg), rgIssuer: s(g.rgIssuer), maritalStatus: s(g.maritalStatus), phone: s(g.phone),
    email: s(g.email), address: s(g.address), kinship: s(g.kinship), relation: s(g.relation), isTreatmentResponsible: g.isTreatmentResponsible,
  }));
  return (
    <Panel>
      <PatientForm action={updatePatientAction} defaults={defaults} guardians={guardians} mode="edit" />
    </Panel>
  );
}
