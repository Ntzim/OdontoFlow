import type { Metadata } from "next";
import { requireUser } from "@/server/auth";
import { getPatient } from "@/server/patients";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { ageFrom } from "@/lib/format";
import { Odontogram } from "@/components/clinical/odontogram";

export const metadata: Metadata = { title: "Odontograma" };

export default async function OdontogramPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser("clinical.read");
  const p = await getPatient(user, id);
  const [records, users] = await Promise.all([
    db.toothRecord.findMany({ where: { patientId: id }, orderBy: { createdAt: "desc" } }),
    db.user.findMany({ where: { clinicId: user.clinicId }, select: { id: true, name: true } }),
  ]);
  const age = ageFrom(p.birthDate);
  const dentition = age === null || age >= 13 ? "permanent" : age < 6 ? "deciduous" : "mixed";
  return (
    <Odontogram
      patientId={id}
      canWrite={can(user.role, "clinical.write")}
      defaultDentition={dentition}
      records={records.map((r) => ({
        id: r.id, tooth: r.tooth, condition: r.condition, status: r.status, surfaces: r.surfaces, notes: r.notes,
        createdAt: r.createdAt.toISOString(), author: users.find((u) => u.id === r.createdById)?.name ?? null,
      }))}
    />
  );
}
