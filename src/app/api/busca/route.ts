import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/server/auth";
import { can } from "@/lib/permissions";
import { onlyDigits, formatCpf, formatPhone } from "@/lib/format";
import type { Prisma } from "@/generated/prisma/client";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (!can(user.role, "patients.read")) return NextResponse.json({ results: [] });

  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ results: [] });
  const digits = onlyDigits(q);

  const or: Prisma.PatientWhereInput[] = [
    { fullName: { contains: q, mode: "insensitive" } },
    { socialName: { contains: q, mode: "insensitive" } },
  ];
  if (digits.length >= 3) {
    or.push({ cpf: { contains: digits } }, { phone: { contains: digits } }, { whatsapp: { contains: digits } });
  }
  if (/^\d{1,7}$/.test(q)) or.push({ recordNumber: Number(q) });

  const patients = await db.patient.findMany({
    where: { clinicId: user.clinicId, OR: or },
    select: { id: true, fullName: true, socialName: true, recordNumber: true, cpf: true, phone: true, whatsapp: true },
    orderBy: { fullName: "asc" },
    take: 8,
  });

  return NextResponse.json({
    results: patients.map((p) => ({
      id: p.id,
      title: p.socialName ? `${p.socialName} (${p.fullName})` : p.fullName,
      subtitle: [`Prontuário nº ${p.recordNumber}`, p.cpf && formatCpf(p.cpf), formatPhone(p.whatsapp ?? p.phone)].filter(Boolean).join(" · "),
      href: `/pacientes/${p.id}`,
    })),
  });
}
