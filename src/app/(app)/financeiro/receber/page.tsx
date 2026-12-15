import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownToLine, Plus, Search, X } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { monthBounds } from "@/server/finance";
import { RECEIVABLE_STATUS, isMonth, monthLabel, receivableBalance } from "@/lib/finance";
import { formatDateOnly, formatMoney, parseDateOnly } from "@/lib/format";
import { todayLocal } from "@/lib/agenda";
import { Alert, Badge, EmptyState, LinkButton, Panel, Table, Td, Th, cx, chipClass } from "@/components/ui";
import { FilterSheet } from "@/components/sheet";
import { Pagination } from "@/components/pagination";
import type { Prisma } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Contas a receber" };
const PER_PAGE = 30;
const FILTERS = [
  { key: "abertas", label: "Em aberto" },
  { key: "vencidas", label: "Vencidas" },
  { key: "pagas", label: "Pagas" },
  { key: "canceladas", label: "Canceladas" },
  { key: "todas", label: "Todas" },
] as const;

export default async function ReceivablesPage({ searchParams }: { searchParams: Promise<{ situacao?: string; mes?: string; paciente?: string; q?: string; pagina?: string; ok?: string }> }) {
  const user = await requireUser("finance.read");
  const sp = await searchParams;
  const situacao = FILTERS.find((f) => f.key === sp.situacao)?.key ?? "abertas";
  const mes = isMonth(sp.mes) ? sp.mes : undefined;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.max(1, Number(sp.pagina) || 1);
  const today = parseDateOnly(todayLocal())!;
  const patient = sp.paciente ? await db.patient.findFirst({ where: { id: sp.paciente, clinicId: user.clinicId }, select: { id: true, fullName: true } }) : null;

  const where: Prisma.ReceivableWhereInput = { clinicId: user.clinicId };
  if (situacao === "abertas") where.status = { in: ["OPEN", "PARTIAL"] };
  if (situacao === "vencidas") Object.assign(where, { status: { in: ["OPEN", "PARTIAL"] }, dueDate: { lt: today } });
  if (situacao === "pagas") where.status = "PAID";
  if (situacao === "canceladas") where.status = "CANCELLED";
  if (mes) {
    const b = monthBounds(mes);
    where.dueDate = { ...(where.dueDate as object), gte: b.startD, lt: b.endD };
  }
  if (patient) where.patientId = patient.id;
  else if (q) where.patient = { fullName: { contains: q, mode: "insensitive" } };

  const [total, rows, all] = await Promise.all([
    db.receivable.count({ where }),
    db.receivable.findMany({
      where,
      orderBy: situacao === "pagas" || situacao === "canceladas" ? [{ updatedAt: "desc" }] : [{ dueDate: "asc" }, { installment: "asc" }],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: { patient: { select: { id: true, fullName: true } }, payments: { where: { cancelledAt: null }, select: { amount: true, cancelledAt: true } }, treatmentPlan: { select: { id: true, title: true } } },
    }),
    // totais do filtro inteiro (não só da página)
    db.receivable.findMany({ where, select: { amount: true, discount: true, status: true, payments: { where: { cancelledAt: null }, select: { amount: true, cancelledAt: true } } } }),
  ]);
  const sums = all.reduce((s, r) => {
    const b = receivableBalance(r);
    return r.status === "CANCELLED" ? s : { due: s.due + b.due, paid: s.paid + b.paid, balance: s.balance + b.balance };
  }, { due: 0, paid: 0, balance: 0 });

  const link = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ situacao, mes, paciente: patient?.id, q: patient ? undefined : q || undefined, ...patch })) if (v) p.set(k, v);
    return `/financeiro/receber?${p}`;
  };
  const canWrite = can(user.role, "finance.write");

  return (
    <Panel>
      {sp.ok === "criada" && <div className="mb-4"><Alert tone="ok">Cobrança lançada{patient ? ` para ${patient.fullName}` : ""}.</Alert></div>}
      <div className="mb-5 flex flex-wrap items-center gap-2 sm:flex-col sm:items-stretch sm:gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex-none">
          {patient ? (
            <span className="inline-flex h-10 items-center gap-2 rounded-full bg-acao-suave px-4 text-corpo text-acao">
              {patient.fullName}
              <Link href={link({ paciente: undefined })} className="alvo" aria-label="Remover filtro de paciente"><X size={14} aria-hidden /></Link>
            </span>
          ) : (
            <form className="flex min-w-0 flex-1 gap-2 sm:flex-none" role="search">
              <input type="hidden" name="situacao" value={situacao} />
              {mes && <input type="hidden" name="mes" value={mes} />}
              <label className="flex h-10 w-full items-center sm:w-64 gap-2 rounded-full border border-linha px-3.5 focus-within:border-marca">
                <Search size={16} className="text-tinta-3" aria-hidden /><span className="sr-only">Paciente</span>
                <input name="q" defaultValue={q} placeholder="Nome do paciente" className="min-w-0 flex-1 bg-transparent text-corpo outline-none" />
              </label>
            </form>
          )}
          {mes && (
            <span className="inline-flex h-10 items-center gap-2 rounded-full bg-rebaixo px-4 text-corpo">
              Vencimento em {monthLabel(mes)}
              <Link href={link({ mes: undefined })} className="alvo" aria-label="Remover filtro de mês"><X size={14} aria-hidden /></Link>
            </span>
          )}
        </div>
        <div className="contents sm:flex sm:flex-wrap sm:items-center sm:gap-1.5">
          <FilterSheet title="Mostrar contas" label={FILTERS.find((f) => f.key === situacao)?.label ?? "Filtros"}>
          <div className="flex flex-wrap gap-1.5 sm:contents">
          {FILTERS.map((f) => (
            <Link key={f.key} href={link({ situacao: f.key, pagina: undefined })} className={chipClass(situacao === f.key)}>{f.label}</Link>
          ))}
          </div>
          </FilterSheet>
          {canWrite && <LinkButton href={`/financeiro/receber/nova${patient ? `?paciente=${patient.id}` : ""}`} variant="primario" size="sm" icon={Plus} className="max-sm:w-full sm:ml-1">Nova cobrança</LinkButton>}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={ArrowDownToLine} title="Nenhuma conta neste filtro">Cobranças avulsas e parcelas de planos aprovados aparecem aqui.</EmptyState>
      ) : (
        <>
          <p className="sr-only">Totais do filtro</p>
          <dl className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-apoio text-tinta-3">
            <div><dt className="inline">Contas: </dt><dd className="num inline text-tinta-1">{total}</dd></div>
            <div><dt className="inline">Valor: </dt><dd className="num inline text-tinta-1">{formatMoney(sums.due)}</dd></div>
            <div><dt className="inline">Pago: </dt><dd className="num inline text-ok">{formatMoney(sums.paid)}</dd></div>
            <div><dt className="inline">Saldo: </dt><dd className="num inline text-tinta-1">{formatMoney(sums.balance)}</dd></div>
          </dl>
          <Table cards main={1}>
            <thead><tr><Th>Vencimento</Th><Th>Paciente</Th><Th>Descrição</Th><Th className="text-right sm:max-xl:hidden">Valor</Th><Th className="text-right">Saldo</Th><Th>Situação</Th>{canWrite && <Th><span className="sr-only">Ação</span></Th>}</tr></thead>
            <tbody>
              {rows.map((r) => {
                const b = receivableBalance(r);
                const late = (r.status === "OPEN" || r.status === "PARTIAL") && r.dueDate < today;
                return (
                  <tr key={r.id} className="hover:bg-hover">
                    <Td className={cx("num whitespace-nowrap", late ? "text-erro" : "text-tinta-2")}>{formatDateOnly(r.dueDate)}</Td>
                    <Td><Link href={link({ paciente: r.patient.id, pagina: undefined })} className="hover:underline" title="Ver só as contas deste paciente">{r.patient.fullName}</Link></Td>
                    <Td>
                      <Link href={`/financeiro/receber/${r.id}`} className="text-tinta-1 hover:underline">{r.description}</Link>
                      {r.treatmentPlan && <span className="block text-legenda text-tinta-3">Plano: {r.treatmentPlan.title}</span>}
                    </Td>
                    <Td className="num whitespace-nowrap text-right sm:max-xl:hidden">{formatMoney(b.due)}</Td>
                    <Td className="num whitespace-nowrap text-right">{r.status === "CANCELLED" ? "—" : formatMoney(b.balance)}</Td>
                    <Td>{late ? <Badge tone="erro">Vencida</Badge> : <Badge tone={RECEIVABLE_STATUS[r.status].tone}>{RECEIVABLE_STATUS[r.status].label}</Badge>}</Td>
                    {canWrite && <Td className="text-right">{(r.status === "OPEN" || r.status === "PARTIAL") && <LinkButton href={`/financeiro/receber/${r.id}#pagamento`} size="sm" variant="suave" aria-label={`Receber ${r.description} de ${r.patient.fullName}`}>Receber</LinkButton>}</Td>}
                  </tr>
                );
              })}
            </tbody>
          </Table>
          <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} total={total} href={(n) => link({ pagina: String(n) })} />
        </>
      )}
    </Panel>
  );
}
