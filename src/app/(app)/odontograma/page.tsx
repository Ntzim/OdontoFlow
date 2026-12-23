import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { Tooth } from "@/components/icons";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { formatDate, onlyDigits } from "@/lib/format";
import { Avatar, EmptyState, PageHeader, Panel, PanelHeader } from "@/components/ui";
import type { Prisma } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Odontograma" };

export default async function OdontogramIndex({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser("clinical.read");
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const where: Prisma.PatientWhereInput = { clinicId: user.clinicId };
  if (q) {
    const d = onlyDigits(q);
    where.OR = [{ fullName: { contains: q, mode: "insensitive" } }, ...(d.length >= 3 ? [{ cpf: { contains: d } }] : []), ...(/^\d{1,7}$/.test(q) ? [{ recordNumber: Number(q) }] : [])];
  }
  const patients = q
    ? await db.patient.findMany({ where, orderBy: { fullName: "asc" }, take: 30, select: { id: true, fullName: true, recordNumber: true } })
    : [];
  // Atualizados recentemente no odontograma
  const recent = q
    ? []
    : await db.toothRecord.findMany({ where: { clinicId: user.clinicId }, orderBy: { createdAt: "desc" }, distinct: ["patientId"], take: 12, select: { createdAt: true, patient: { select: { id: true, fullName: true, recordNumber: true } } } });

  return (
    <>
      <PageHeader title="Odontograma" hint="Escolha o paciente para abrir o odontograma." />
      <Panel>
        <form className="mb-6 flex max-w-xl gap-2" role="search">
          <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-linha px-4 focus-within:border-marca">
            <Search size={17} className="text-tinta-3" aria-hidden /><span className="sr-only">Buscar paciente</span>
            <input name="q" defaultValue={q} autoFocus placeholder="Nome, CPF ou nº do prontuário" className="min-w-0 flex-1 bg-transparent text-corpo outline-none" />
          </label>
          <button className="h-11 rounded-full bg-acao px-5 text-corpo text-acao-texto">Buscar</button>
        </form>
        {q ? (
          patients.length === 0 ? <EmptyState icon={Search} title="Nenhum paciente encontrado" /> : (
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {patients.map((p) => (
                <li key={p.id}><Link href={`/pacientes/${p.id}/odontograma`} className="flex items-center gap-3 rounded-2xl border border-linha p-3 hover:border-linha-forte hover:shadow-card"><Avatar name={p.fullName} size={34} /><span><span className="block text-corpo">{p.fullName}</span><span className="num text-legenda text-tinta-3">nº {p.recordNumber}</span></span></Link></li>
              ))}
            </ul>
          )
        ) : (
          <>
            <PanelHeader icon={Tooth} title="Atualizados recentemente" />
            {recent.length === 0 ? <EmptyState icon={Tooth} title="Nenhum odontograma preenchido ainda">Busque um paciente acima para começar.</EmptyState> : (
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {recent.map((r) => (
                  <li key={r.patient.id}><Link href={`/pacientes/${r.patient.id}/odontograma`} className="flex items-center gap-3 rounded-2xl border border-linha p-3 hover:border-linha-forte hover:shadow-card"><Avatar name={r.patient.fullName} size={34} /><span className="min-w-0 flex-1"><span className="block truncate text-corpo">{r.patient.fullName}</span><span className="text-legenda text-tinta-3">nº {r.patient.recordNumber} · {formatDate(r.createdAt)}</span></span></Link></li>
                ))}
              </ul>
            )}
          </>
        )}
      </Panel>
    </>
  );
}
