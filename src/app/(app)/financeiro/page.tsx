import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, ChevronLeft, ChevronRight, Hourglass, PiggyBank, Receipt, TrendingUp, Wallet } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { currentMonth, getFinanceOverview } from "@/server/finance";
import { CATEGORY_LABEL, METHOD_LABEL, isMonth, monthLabel, shiftMonth } from "@/lib/finance";
import { formatDateOnly, formatDateTime, formatMoney, plural } from "@/lib/format";
import { Badge, EmptyState, LinkButton, Panel, PanelHeader, StatCard, buttonClass, cx } from "@/components/ui";
import { BarChart } from "@/components/bar-chart";

export const metadata: Metadata = { title: "Financeiro" };

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const user = await requireUser("finance.read");
  const sp = await searchParams;
  const ym = isMonth(sp.mes) ? sp.mes : currentMonth();
  const [d, anyReceivable, anyExpense] = await Promise.all([
    getFinanceOverview(user.clinicId, ym),
    db.receivable.findFirst({ where: { clinicId: user.clinicId }, select: { id: true } }),
    db.expense.findFirst({ where: { clinicId: user.clinicId }, select: { id: true } }),
  ]);
  // Ilustração só para quem ainda não lançou nada; mês vazio de quem já tem histórico fica com o ícone
  const firstTime = !anyReceivable && !anyExpense;
  const canWrite = can(user.role, "finance.write");
  const isCurrent = ym === currentMonth();
  const series = (k: "in" | "out") => d.series.map((s) => ({ label: monthLabel(s.ym, true), fullLabel: monthLabel(s.ym), value: s[k], display: formatMoney(s[k]) }));
  const methodTotal = d.byMethod.reduce((s, m) => s + m.amount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={`/financeiro?mes=${shiftMonth(ym, -1)}`} className={buttonClass("secundario", "md", "w-10 px-0 pointer-coarse:w-11")} aria-label="Mês anterior"><ChevronLeft size={16} aria-hidden /></Link>
          <h2 className="min-w-44 text-center text-titulo first-letter:uppercase">{d.label}</h2>
          <Link href={`/financeiro?mes=${shiftMonth(ym, 1)}`} className={buttonClass("secundario", "md", "w-10 px-0 pointer-coarse:w-11")} aria-label="Próximo mês"><ChevronRight size={16} aria-hidden /></Link>
          {!isCurrent && <Link href="/financeiro" className={buttonClass("fantasma", "sm")}>Mês atual</Link>}
        </div>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/financeiro/despesas" icon={ArrowUpFromLine}>Lançar despesa</LinkButton>
            <LinkButton href="/financeiro/receber/nova" variant="primario" icon={ArrowDownToLine}>Nova cobrança</LinkButton>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={TrendingUp} label="Faturamento" value={formatMoney(d.billed)} hint={`${plural(d.billedCount, "cobrança", "cobranças")} com vencimento no mês`} href={`/financeiro/receber?mes=${ym}&situacao=todas`} />
        <StatCard icon={Wallet} tone="ok" label="Recebido" value={formatMoney(d.received)} hint={plural(d.receivedCount, "pagamento entrou no mês", "pagamentos entraram no mês")} />
        <StatCard icon={Hourglass} tone={d.toReceive ? "aviso" : "neutro"} label="A receber no mês" value={formatMoney(d.toReceive)} hint="saldo das parcelas que vencem no mês" href={`/financeiro/receber?mes=${ym}`} />
        <StatCard icon={PiggyBank} tone={d.profit < 0 ? "erro" : "marca"} label="Lucro de caixa" value={formatMoney(d.profit)} hint={`recebido − despesas pagas (${formatMoney(d.expensesPaid)})`} />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel className="min-w-0">
          <PanelHeader icon={Wallet} title="Recebido por mês" subtitle="Pagamentos que entraram, sem estornos" />
          <BarChart data={series("in")} caption="Recebido por mês nos últimos 6 meses" emptyText="Nenhum pagamento nos últimos 6 meses." />
        </Panel>
        <Panel className="min-w-0">
          <PanelHeader icon={ArrowUpFromLine} title="Despesas pagas por mês" subtitle={`Previstas para ${monthLabel(ym, true)}: ${formatMoney(d.expensesDue)}`} />
          <BarChart data={series("out")} caption="Despesas pagas por mês nos últimos 6 meses" emptyText="Nenhuma despesa paga nos últimos 6 meses." />
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel className="min-w-0 xl:col-span-2">
          <PanelHeader icon={Receipt} title="Recebimentos do mês" subtitle={d.payments.length ? "Os mais recentes" : undefined} />
          {d.payments.length === 0 ? (
            <EmptyState icon={Receipt} art={firstTime ? "finance" : undefined} title="Nenhum pagamento neste mês">Os pagamentos registrados nas contas a receber aparecem aqui.</EmptyState>
          ) : (
            <ul className="divide-y divide-linha">
              {d.payments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-corpo">
                  <div className="min-w-0">
                    <Link href={p.receivable ? `/financeiro/receber/${p.receivable.id}` : `/pacientes/${p.patient.id}/financeiro`} className={cx("hover:underline", p.cancelledAt && "text-tinta-3 line-through")}>{p.patient.fullName}</Link>
                    <span className="block truncate text-legenda text-tinta-3">{formatDateTime(p.paidAt)} · {METHOD_LABEL[p.method]}{p.receivable ? ` · ${p.receivable.description}` : ""}</span>
                  </div>
                  {p.cancelledAt ? <Badge tone="neutro">Estornado</Badge> : <span className="num whitespace-nowrap">{formatMoney(p.amount)}</span>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel className="min-w-0">
          <PanelHeader title="Por forma de pagamento" />
          {d.byMethod.length === 0 ? (
            <p className="text-apoio text-tinta-3">Sem recebimentos no mês.</p>
          ) : (
            <ul className="space-y-3 text-corpo">
              {d.byMethod.map((m) => (
                <li key={m.method}>
                  <div className="flex justify-between"><span>{METHOD_LABEL[m.method]}</span><span className="num">{formatMoney(m.amount)}</span></div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-rebaixo"><div className="h-full rounded-full bg-marca" style={{ width: `${(m.amount / methodTotal) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel className="min-w-0">
          <PanelHeader icon={AlertTriangle} title="Em atraso" subtitle={d.overdueCount ? `${plural(d.overdueCount, "parcela", "parcelas")} · ${formatMoney(d.overdueTotal)}` : "Nenhuma parcela vencida"} action={d.overdueCount ? <LinkButton href="/financeiro/receber?situacao=vencidas" size="sm" variant="fantasma">Ver todas</LinkButton> : undefined} />
          {d.overdue.length > 0 && (
            <ul className="divide-y divide-linha">
              {d.overdue.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-corpo">
                  <div className="min-w-0">
                    <Link href={`/financeiro/receber/${r.id}`} className="hover:underline">{r.patient.fullName}</Link>
                    <span className="block truncate text-legenda text-tinta-3">venceu {formatDateOnly(r.dueDate)} · {r.description}</span>
                  </div>
                  <span className="num whitespace-nowrap text-erro">{formatMoney(r.balance)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel className="min-w-0">
          <PanelHeader icon={ArrowUpFromLine} title="Despesas a pagar" subtitle="Vencidas e as que vencem até o fim do mês" action={<LinkButton href="/financeiro/despesas?situacao=abertas" size="sm" variant="fantasma">Abrir</LinkButton>} />
          {d.toPay.length === 0 ? (
            <p className="text-apoio text-tinta-3">Nada pendente.</p>
          ) : (
            <ul className="divide-y divide-linha">
              {d.toPay.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2.5 text-corpo">
                  <div className="min-w-0">
                    <span>{e.description}</span>
                    <span className="block text-legenda text-tinta-3">{CATEGORY_LABEL[e.category]} · vence {formatDateOnly(e.dueDate)}</span>
                  </div>
                  <span className="num whitespace-nowrap">{formatMoney(e.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
