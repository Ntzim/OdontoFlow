import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/server/auth";
import { can } from "@/lib/permissions";
import { audit } from "@/server/audit";

// Exportação completa dos dados do paciente (LGPD: acesso e portabilidade).
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (!can(user.role, "clinical.read")) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  const { id } = await params;
  const patient = await db.patient.findFirst({
    where: { id, clinicId: user.clinicId },
    include: {
      guardians: true,
      clinicalForms: { orderBy: [{ type: "asc" }, { version: "asc" }] },
      toothRecords: { orderBy: { createdAt: "asc" } },
      evolutions: { orderBy: { performedAt: "asc" } },
      treatmentPlans: { include: { options: { include: { items: true } } } },
      appointments: { orderBy: { startAt: "asc" } },
      receivables: { include: { payments: true } },
      documents: { select: { id: true, type: true, title: true, status: true, issuedAt: true, data: true } },
      files: { select: { id: true, kind: true, originalName: true, mimeType: true, size: true, sha256: true, takenAt: true, notes: true, createdAt: true } },
      communications: true,
      consents: true,
    },
  });
  if (!patient) return NextResponse.json({ error: "Paciente não encontrado" }, { status: 404 });
  await audit(user, "patient.export", "Patient", id);
  const body = JSON.stringify({ exportedAt: new Date().toISOString(), exportedBy: user.name, patient }, null, 2);
  const name = `paciente-${patient.recordNumber}-${new Date().toISOString().slice(0, 10)}.json`;
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
