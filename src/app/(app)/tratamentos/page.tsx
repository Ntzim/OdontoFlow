import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Hourglass, ListChecks, PencilRuler, Plus, Search, Stethoscope } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { formatDate, formatMoney } from "@/lib/format";
import { PLAN_STATUS, PLAN_STATUSES, optionTotals, type PlanStatus } from "@/lib/treatment";
import { Badge, EmptyState, LinkButton, PageHeader, Panel, StatCard, Table, Td, Th, chipClass } from "@/components/ui";
import { FilterSheet } from "@/components/sheet";
import { Pagination } from "@/components/pagination";
import type { Prisma } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Tratamentos e orçamentos" };
const PER_PAGE = 25;

export default async function TreatmentsPage({ searchParams }: { searchParams: Promise<{ q?: string; situacao?: string; pagina?: string }> }) {
  const user = await requireUser("clinical.read");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const situacao = PLAN_STATUSES.find((s) => s === sp.situacao);
  const page = Math.max(1, Number(sp.pagina) || 1);
  const where: Prisma.TreatmentPlanWhereInput = { clinicId: user.clinicId };
  if (situacao) where.status = situacao;
  if (q) where.OR = [{ patient: { fullName: { contains: q, mode: "insensitive" } } }, { title: { contains: q, mode: "insensitive" } }];

  const optionInclude = { options: { select: { id: true, number: true, discount: true, items: { select: { unitPrice: true, quantity: true, discount: true, done: true } } } } } as const;
  const [total, plans, counts, pending, active] = await Promise.all([
    db.treatmentPlan.count({ where }),
    db.treatmentPlan.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: { patient: { select: { id: true, fullName: true, recordNumber: true } }, ...optionInclude },
    }),
    db.treatmentPlan.groupBy({ by: ["status"], where: { clinicId: user.clinicId }, _count: true }),
    // orçamentos apresentados aguardando resposta: soma da maior opção de cada plano
    db.treatmentPlan.findMany({ where: { clinicId: user.clinicId, status: "PRESENTED" }, include: optionInclude }),
    db.treatmentPlan.findMany({ where: { clinicId: user.clinicId, status: { in: ["APPROVED", "IN_PROGRESS"] } }, include: optionInclude }),
  ]);
  const count = (s: PlanStatus) => counts.find((c) => c.status === s)?._count ?? 0;
  const pendingValue = pending.reduce((s, p) => s + Math.max(0, ...p.options.map((o) => optionTotals(o).total)), 0);
  const activeValue = active.reduce((s, p) => s + optionTotals(p.options.find((o) => o.id === p.chosenOptionId) ?? { discount: 0, items: [] }).total, 0);

  const link = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, situacao, ...patch })) if (v) p.set(k, v);
    return `/tratamentos${p.size ? `?${p}` : ""}`;
  };
  const chip = (label: string, value: string | undefined, n?: number) => (
    <Link key={label} href={link({ situacao: value, pagina: undefined })} className={chipClass(situacao === value)}>
      {label}{n ? <span className="num">{n}</span> : null}
    </Link>
  );
  const canWrite = can(user.role, "treatment.write");

  return (
    <>
      <PageHeader
        title="Tratamentos e orçamentos"
        hint="Planos com até 3 opções. Ao aprovar, a opção escolhida gera as parcelas no financeiro."
        actions={canWrite ? <LinkButton href="/tratamentos/novo" variant="primario" icon={Plus}>Novo plano</LinkButton> : undefined}
      />
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={PencilRuler} label="Em elaboração" value={count("DRAFT")} href={link({ situacao: "DRAFT", pagina: undefined })} />
        <StatCard icon={Hourglass} tone="info" label="Aguardando resposta" value={count("PRESENTED")} hint={pendingValue ? `até ${formatMoney(pendingValue)} em orçamentos` : "nenhum orçamento pendente"} href={link({ situacao: "PRESENTED", pagina: undefined })} />
        <StatCard icon={Stethoscope} tone="marca" label="Aprovados e em andamento" value={count("APPROVED") + count("IN_PROGRESS")} hint={activeValue ? `${formatMoney(activeValue)} contratados` : undefined} />
        <StatCard icon={CheckCircle2} tone="ok" label="Concluídos" value={count("COMPLETED")} href={link({ situacao: "COMPLETED", pagina: undefined })} />
      </div>
      <Panel>
        <div className="mb-5 flex flex-wrap items-center gap-2 sm:flex-col sm:items-stretch sm:gap-3 xl:flex-row xl:items-center xl:justify-between">
          <form className="flex min-w-0 flex-1 gap-2 sm:w-full sm:flex-none sm:flex-wrap xl:max-w-md xl:shrink" role="search">
            {situacao && <input type="hidden" name="situacao" value={situacao} />}
            <label className="flex h-10 min-w-0 flex-1 sm:min-w-56 items-center gap-2 rounded-full border border-linha px-3.5 focus-within:border-marca">
              <Search size={16} className="text-tinta-3" aria-hidden /><span className="sr-only">Paciente ou plano</span>
              <input name="q" defaultValue={q} placeholder="Paciente ou nome do plano" className="min-w-0 flex-1 bg-transparent text-corpo outline-none" />
            </label>
            <button className="hidden h-10 sm:block rounded-full bg-acao-suave px-4 text-corpo text-acao">Buscar</button>
          </form>
          <FilterSheet title="Mostrar planos" active={situacao ? PLAN_STATUS[situacao].label : undefined} clear={link({ situacao: undefined, pagina: undefined })}>
          <div className="flex flex-wrap gap-1.5">
            {chip("Todos", undefined)}
            {PLAN_STATUSES.map((s) => chip(PLAN_STATUS[s].label, s, count(s)))}
          </div>
          </FilterSheet>
        </div>
        {plans.length === 0 ? (
          <EmptyState icon={ListChecks} art={q || situacao ? undefined : "treatment"} title={q || situacao ? "Nenhum plano encontrado" : "Nenhum plano de tratamento ainda"} action={canWrite && !(q || situacao) ? <LinkButton href="/tratamentos/novo" variant="primario" icon={Plus}>Criar o primeiro</LinkButton> : undefined}>
            {q || situacao ? "Ajuste a busca ou os filtros." : "Monte o plano a partir do odontograma, apresente as opções e registre a aprovação."}
          </EmptyState>
        ) : (
          <>
            <Table cards>
              <thead><tr><Th>Plano</Th><Th>Paciente</Th><Th>Opções</Th><Th className="text-right">Valor</Th><Th>Progresso</Th><Th>Situação</Th></tr></thead>
              <tbody>
                {plans.map((p) => {
                  const chosen = p.options.find((o) => o.id === p.chosenOptionId);
                  const totals = p.options.map((o) => optionTotals(o).total);
                  const value = chosen ? formatMoney(optionTotals(chosen).total) : totals.length > 1 ? `${formatMoney(Math.min(...totals))} – ${formatMoney(Math.max(...totals))}` : formatMoney(totals[0] ?? 0);
                  const done = chosen ? chosen.items.filter((i) => i.done).length : 0;
                  const st = PLAN_STATUS[p.status as PlanStatus];
                  return (
                    <tr key={p.id} className="hover:bg-hover">
                      <Td>
                        <Link href={`/tratamentos/${p.id}`} className="text-tinta-1 hover:underline">{p.title}</Link>
                        <span className="block text-legenda text-tinta-3">atualizado em {formatDate(p.updatedAt)}</span>
                      </Td>
                      <Td><Link href={`/pacientes/${p.patient.id}/tratamentos`} className="hover:underline">{p.patient.fullName}</Link><span className="num block text-legenda text-tinta-3">nº {p.patient.recordNumber}</span></Td>
                      <Td className="text-tinta-2">{chosen ? `Opção ${chosen.number} escolhida` : `${p.options.length} opç${p.options.length > 1 ? "ões" : "ão"}`}</Td>
                      <Td className="num whitespace-nowrap text-right">{value}</Td>
                      <Td>
                        {chosen && chosen.items.length ? (
                          <span className="flex items-center gap-2 text-apoio text-tinta-3">
                            <span className="h-1.5 w-20 overflow-hidden rounded-full bg-rebaixo"><span className="block h-full rounded-full bg-ok" style={{ width: `${(done / chosen.items.length) * 100}%` }} /></span>
                            <span className="num">{done}/{chosen.items.length}</span>
                          </span>
                        ) : <span className="text-tinta-3">—</span>}
                      </Td>
                      <Td><Badge tone={st.tone}>{st.label}</Badge></Td>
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
