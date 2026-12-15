import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, Search, CircleCheck, CircleDashed, PencilLine } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { formatDate, onlyDigits } from "@/lib/format";
import { Avatar, Badge, EmptyState, PageHeader, Panel, Table, Td, Th, cx, chipClass } from "@/components/ui";
import { FilterSheet } from "@/components/sheet";
import { Pagination } from "@/components/pagination";
import type { Prisma } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Prontuários" };
const PER_PAGE = 20;

export default async function ChartsPage({ searchParams }: { searchParams: Promise<{ q?: string; filtro?: string; pagina?: string }> }) {
  const user = await requireUser("clinical.read");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.max(1, Number(sp.pagina) || 1);
  const where: Prisma.PatientWhereInput = { clinicId: user.clinicId, status: { not: "LEAD" } };
  if (sp.filtro === "anamnese") where.clinicalForms = { none: { type: "ANAMNESIS" } };
  if (sp.filtro === "rascunho") where.evolutions = { some: { status: "DRAFT" } };
  if (q) {
    const d = onlyDigits(q);
    where.OR = [{ fullName: { contains: q, mode: "insensitive" } }, ...(d.length >= 3 ? [{ cpf: { contains: d } }] : []), ...(/^\d{1,7}$/.test(q) ? [{ recordNumber: Number(q) }] : [])];
  }
  const [total, rows] = await Promise.all([
    db.patient.count({ where }),
    db.patient.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      select: {
        id: true, fullName: true, recordNumber: true,
        clinicalForms: { select: { type: true }, distinct: ["type"] },
        evolutions: { where: { status: "FINALIZED" }, orderBy: { performedAt: "desc" }, take: 1, select: { performedAt: true, procedure: true } },
        _count: { select: { evolutions: { where: { status: "DRAFT" } } } },
      },
    }),
  ]);
  const link = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, filtro: sp.filtro, ...patch })) if (v) p.set(k, v);
    return `/prontuarios${p.size ? `?${p}` : ""}`;
  };
  const chip = (label: string, filtro: string | undefined) => (
    <Link href={link({ filtro, pagina: undefined })} className={chipClass(sp.filtro === filtro)}>{label}</Link>
  );
  const mark = (ok: boolean, label: string) => (
    <span className={cx("inline-flex items-center gap-1 text-apoio", ok ? "text-ok" : "text-tinta-3")}>
      {ok ? <CircleCheck size={13} aria-hidden /> : <CircleDashed size={13} aria-hidden />} {label}
    </span>
  );

  return (
    <>
      <PageHeader title="Prontuários" hint="Situação do prontuário de cada paciente: o que falta preencher e o último atendimento." />
      <Panel>
        <div className="mb-5 flex flex-wrap items-center gap-2 sm:flex-col sm:items-stretch sm:gap-3 lg:flex-row lg:items-center lg:justify-between">
          <form className="flex min-w-0 flex-1 gap-2 sm:w-full sm:max-w-md sm:flex-none lg:shrink" role="search">
            {sp.filtro && <input type="hidden" name="filtro" value={sp.filtro} />}
            <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-linha px-3.5 focus-within:border-marca">
              <Search size={16} className="text-tinta-3" aria-hidden /><span className="sr-only">Buscar</span>
              <input name="q" defaultValue={q} placeholder="Nome, CPF ou nº do prontuário" className="min-w-0 flex-1 bg-transparent text-corpo outline-none" />
            </label>
            <button className="hidden h-10 sm:block rounded-full bg-acao-suave px-4 text-corpo text-acao">Buscar</button>
          </form>
          <FilterSheet title="Mostrar prontuários" active={sp.filtro === "anamnese" ? "Anamnese pendente" : sp.filtro === "rascunho" ? "Com rascunho" : undefined} clear={link({ filtro: undefined, pagina: undefined })}><div className="flex flex-wrap gap-1.5">{chip("Todos", undefined)}{chip("Anamnese pendente", "anamnese")}{chip("Com rascunho", "rascunho")}</div></FilterSheet>
        </div>
        {rows.length === 0 ? (
          <EmptyState icon={ClipboardList} title={q || sp.filtro ? "Nenhum prontuário encontrado" : "Nenhum prontuário ainda"}>{q || sp.filtro ? undefined : "Cada paciente cadastrado ganha um prontuário automaticamente."}</EmptyState>
        ) : (
          <>
            <Table cards>
              <thead><tr><Th>Paciente</Th><Th>Preenchimento</Th><Th>Último atendimento</Th><Th /></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const types = new Set(r.clinicalForms.map((f) => f.type));
                  const last = r.evolutions[0];
                  return (
                    <tr key={r.id} className="hover:bg-hover">
                      <Td>
                        <Link href={`/pacientes/${r.id}/prontuario`} className="flex items-center gap-3">
                          <Avatar name={r.fullName} size={32} />
                          <span><span className="block text-tinta-1 hover:underline">{r.fullName}</span><span className="num text-legenda text-tinta-3">nº {r.recordNumber}</span></span>
                        </Link>
                      </Td>
                      <Td><div className="flex flex-wrap gap-x-3 gap-y-1">{mark(types.has("ANAMNESIS"), "Anamnese")}{mark(types.has("DENTAL_INQUIRY"), "Inquérito")}{mark(types.has("CLINICAL_EXAM"), "Exame")}</div></Td>
                      <Td>{last ? <span><span className="block">{last.procedure}</span><span className="text-legenda text-tinta-3">{formatDate(last.performedAt)}</span></span> : <span className="text-tinta-3">—</span>}</Td>
                      <Td className="text-right">{r._count.evolutions > 0 && <Badge tone="aviso"><PencilLine size={11} aria-hidden /> {r._count.evolutions} rascunho{r._count.evolutions > 1 ? "s" : ""}</Badge>}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
            <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} total={total} href={(n) => link({ pagina: String(n) })} />
          </>
        )}
      </Panel>
    </>
  );
}
