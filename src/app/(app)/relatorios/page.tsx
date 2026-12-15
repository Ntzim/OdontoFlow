import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CalendarDays, Download, ListChecks, PiggyBank, Receipt, TrendingUp, Users, Wallet, type LucideIcon } from "lucide-react";
import { requireUser } from "@/server/auth";
import { currentMonth } from "@/server/finance";
import { getReports, type ReportKey } from "@/server/reports";
import { monthLabel, shiftMonth } from "@/lib/finance";
import { MAX_MONTHS, reportPeriod, type Cell, type Report, type ReportColumn } from "@/lib/reports";
import { formatMoney } from "@/lib/format";
import { PageHeader, Panel, PanelHeader, StatCard, Table, Td, Th, buttonClass, cx } from "@/components/ui";
import { FilterSheet } from "@/components/sheet";
import { BarChart } from "@/components/bar-chart";

export const metadata: Metadata = { title: "Relatórios" };

const ICON: Record<ReportKey, LucideIcon> = { mensal: TrendingUp, procedimentos: ListChecks, despesas: Receipt, receber: AlertTriangle, pacientes: Users, consultas: CalendarDays };
const SHOWN = 15;
const pct = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

function show(v: Cell, type: ReportColumn["type"]) {
  if (typeof v !== "number") return v;
  return type === "money" ? formatMoney(v) : type === "percent" ? pct(v) : v.toLocaleString("pt-BR");
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ de?: string; ate?: string; tudo?: string }> }) {
  const user = await requireUser("reports.read");
  const sp = await searchParams;
  const now = currentMonth();
  const { from, to, months } = reportPeriod(sp.de, sp.ate, now);
  const d = await getReports(user.clinicId, months);
  const presets = [["Este mês", now, now], ["3 meses", shiftMonth(now, -2), now], ["6 meses", shiftMonth(now, -5), now], ["12 meses", shiftMonth(now, -11), now], ["Ano atual", `${now.slice(0, 4)}-01`, now]];
  const label = from === to ? monthLabel(from) : `${monthLabel(from)} a ${monthLabel(to)}`;
  const chart = (k: "billed" | "received") => d.series.map((s) => ({ label: monthLabel(s.ym, true), fullLabel: monthLabel(s.ym), value: s[k], display: formatMoney(s[k]) }));
  const openTotal = d.aging.reduce((s, a) => s + a.value, 0);

  const table = (key: ReportKey, extra?: React.ReactNode) => {
    const r: Report = d.reports[key];
    const all = sp.tudo === key;
    const rows = all ? r.rows : r.rows.slice(0, key === "mensal" || key === "consultas" ? MAX_MONTHS : SHOWN);
    const right = (c: ReportColumn) => (c.type === "text" ? undefined : "text-right");
    return (
      <Panel id={key} className="min-w-0 scroll-mt-24">
        <PanelHeader icon={ICON[key]} title={r.title} subtitle={r.note} action={r.rows.length ? <a href={`/api/relatorios?tipo=${key}&de=${from}&ate=${to}`} className={buttonClass("secundario", "sm")} aria-label={`Exportar ${r.title} em CSV`}><Download size={14} aria-hidden /> CSV</a> : undefined} />
        {extra}
        {r.rows.length === 0 ? <p className="text-apoio text-tinta-3">{r.empty}</p> : (
          <Table label="Tabela do relatório" narrow={key === "procedimentos" || key === "despesas"}>
            <thead><tr>{r.columns.map((c) => <Th key={c.label} className={right(c)}>{c.label}</Th>)}</tr></thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  {row.map((v, j) => (
                    <Td key={j} className={cx(right(r.columns[j]), r.columns[j].type !== "text" && "num whitespace-nowrap", typeof v === "number" && v < 0 && "text-erro")}>
                      {j === 0 && r.hrefs ? <Link href={r.hrefs[i]} className="hover:underline">{v}</Link> : show(v, r.columns[j].type)}
                    </Td>
                  ))}
                </tr>
              ))}
            </tbody>
            {r.total && <tfoot><tr className="font-medium">{r.total.map((v, j) => <Td key={j} className={cx(right(r.columns[j]), r.columns[j].type !== "text" && "num whitespace-nowrap")}>{show(v, r.columns[j].type)}</Td>)}</tr></tfoot>}
          </Table>
        )}
        {rows.length < r.rows.length && <Link href={`/relatorios?de=${from}&ate=${to}&tudo=${key}#${key}`} className="alvo mt-3 inline-block text-apoio text-marca hover:underline">Ver as {r.rows.length} linhas</Link>}
      </Panel>
    );
  };

  return (
    <>
      <PageHeader title="Relatórios" subtitle={<span className="first-letter:uppercase">{label}</span>} />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <FilterSheet title="Período do relatório" label="Trocar período">
        <div className="flex flex-wrap gap-2 sm:contents">
        {presets.map(([l, a, b]) => {
          const on = a === from && b === to;
          return <Link key={l} href={`/relatorios?de=${a}&ate=${b}`} aria-current={on ? "true" : undefined} className={buttonClass(on ? "primario" : "secundario", "sm")}>{l}</Link>;
        })}
        </div>
        <form key={`${from}${to}`} className="flex items-center gap-2 text-apoio text-tinta-3 max-sm:flex-col max-sm:items-stretch sm:flex-wrap">
          <label className="flex items-center gap-1.5">de <input type="month" name="de" defaultValue={from} max={now} placeholder="AAAA-MM" className="campo !h-9 sm:!w-44 !py-1 text-apoio" /></label>
          <label className="flex items-center gap-1.5">até <input type="month" name="ate" defaultValue={to} placeholder="AAAA-MM" className="campo !h-9 sm:!w-44 !py-1 text-apoio" /></label>
          <button className={buttonClass("suave", "sm")}>Aplicar</button>
        </form>
        </FilterSheet>
      </div>
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={TrendingUp} label="Faturamento" value={formatMoney(d.totals.billed)} hint="cobranças com vencimento no período" />
          <StatCard icon={Wallet} tone="ok" label="Recebido" value={formatMoney(d.totals.received)} hint="pagamentos que entraram no período" />
          <StatCard icon={PiggyBank} tone={d.totals.profit < 0 ? "erro" : "marca"} label="Lucro operacional estimado" value={formatMoney(d.totals.profit)} hint={`recebido − despesas pagas (${formatMoney(d.totals.spent)})`} />
          <StatCard icon={AlertTriangle} tone={d.overdue ? "erro" : "neutro"} label="Inadimplência hoje" value={pct(d.defaultRate)} hint={`${formatMoney(d.overdue)} vencidos e não pagos`} />
        </div>
        <div className="grid gap-5 xl:grid-cols-2">
          <Panel className="min-w-0"><PanelHeader icon={TrendingUp} title="Faturamento por mês" /><BarChart data={chart("billed")} caption={`Faturamento por mês, ${label}`} /></Panel>
          <Panel className="min-w-0"><PanelHeader icon={Wallet} title="Recebido por mês" /><BarChart data={chart("received")} caption={`Recebido por mês, ${label}`} /></Panel>
        </div>
        {table("mensal")}
        <div className="grid gap-5 xl:grid-cols-2">{table("procedimentos")}{table("despesas")}</div>
        {table("receber", openTotal > 0 && (
          <dl className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {d.aging.map((a) => <div key={a.label} className="rounded-2xl bg-rebaixo px-4 py-3"><dt className="text-legenda text-tinta-3">{a.label}</dt><dd className="num mt-0.5 text-titulo">{formatMoney(a.value)}</dd></div>)}
          </dl>
        ))}
        {table("pacientes")}
        {table("consultas", <p className="mb-3 text-apoio text-tinta-2">Faltas: {pct(d.noShowRate)} das consultas que deveriam ter acontecido.</p>)}
      </div>
    </>
  );
}
