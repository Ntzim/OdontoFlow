import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpFromLine, ChevronLeft, ChevronRight } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { todayLocal } from "@/lib/agenda";
import { currentMonth, monthBounds } from "@/server/finance";
import { CATEGORY_LABEL, METHOD_LABEL, isMonth, monthLabel, shiftMonth } from "@/lib/finance";
import { formatDate, formatDateOnly, formatMoney, parseDateOnly } from "@/lib/format";
import { Badge, EmptyState, Panel, PanelHeader, buttonClass, cx, chipClass } from "@/components/ui";
import { DeleteExpense, ExpenseForm, PayExpense } from "@/components/finance/forms";
import type { Prisma } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Despesas" };

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ mes?: string; situacao?: string }> }) {
  const user = await requireUser("finance.read");
  const sp = await searchParams;
  const ym = isMonth(sp.mes) ? sp.mes : currentMonth();
  const onlyOpen = sp.situacao === "abertas";
  const { startD, endD } = monthBounds(ym);
  const today = parseDateOnly(todayLocal())!;
  // "A pagar" mostra tudo o que está pendente, de qualquer mês; a outra visão é por vencimento no mês
  const where: Prisma.ExpenseWhereInput = { clinicId: user.clinicId, ...(onlyOpen ? { paidAt: null } : { dueDate: { gte: startD, lt: endD } }) };
  const rows = await db.expense.findMany({ where, orderBy: { dueDate: "asc" } });
  const total = rows.reduce((s, e) => s + Number(e.amount), 0);
  const paid = rows.filter((e) => e.paidAt).reduce((s, e) => s + Number(e.amount), 0);
  const canWrite = can(user.role, "finance.write");
  const chip = (label: string, href: string, on: boolean) => <Link href={href} className={chipClass(on)}>{label}</Link>;

  return (
    <div className={cx("grid gap-5", canWrite && "xl:grid-cols-[minmax(0,1fr)_380px]")}>
      <Panel className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {onlyOpen ? <h2 className="text-titulo">Todas as despesas a pagar</h2> : (
            <div className="flex items-center gap-2">
              <Link href={`/financeiro/despesas?mes=${shiftMonth(ym, -1)}`} className={buttonClass("secundario", "sm", "w-8 px-0 pointer-coarse:w-11")} aria-label="Mês anterior"><ChevronLeft size={15} aria-hidden /></Link>
              <h2 className="min-w-40 text-center text-titulo first-letter:uppercase">{monthLabel(ym)}</h2>
              <Link href={`/financeiro/despesas?mes=${shiftMonth(ym, 1)}`} className={buttonClass("secundario", "sm", "w-8 px-0 pointer-coarse:w-11")} aria-label="Próximo mês"><ChevronRight size={15} aria-hidden /></Link>
            </div>
          )}
          <div className="flex gap-1.5">{chip("Por mês", "/financeiro/despesas", !onlyOpen)}{chip("A pagar", "/financeiro/despesas?situacao=abertas", onlyOpen)}</div>
        </div>
        {rows.length === 0 ? <EmptyState icon={ArrowUpFromLine} title={onlyOpen ? "Nada a pagar" : "Nenhuma despesa com vencimento neste mês"} /> : (
          <>
            <p className="mb-2 text-apoio text-tinta-3">Total <span className="num text-tinta-1">{formatMoney(total)}</span> · pagas <span className="num text-ok">{formatMoney(paid)}</span> · a pagar <span className="num text-tinta-1">{formatMoney(total - paid)}</span></p>
            <ul className="divide-y divide-linha">
              {rows.map((e) => {
                const late = !e.paidAt && e.dueDate < today;
                return (
                  <li key={e.id} className="py-3 text-corpo">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        {e.description}
                        <span className="block text-apoio text-tinta-3">{CATEGORY_LABEL[e.category]}{e.supplier ? ` · ${e.supplier}` : ""} · vence {formatDateOnly(e.dueDate)}{e.paidAt ? ` · paga em ${formatDate(e.paidAt)}${e.method ? ` (${METHOD_LABEL[e.method]})` : ""}` : ""}</span>
                      </div>
                      <div className="text-right"><span className="num block whitespace-nowrap">{formatMoney(e.amount)}</span><Badge tone={e.paidAt ? "ok" : late ? "erro" : "aviso"}>{e.paidAt ? "Paga" : late ? "Vencida" : "A pagar"}</Badge></div>
                    </div>
                    {canWrite && <div className="mt-2 flex flex-wrap items-start gap-2">{!e.paidAt && <PayExpense id={e.id} today={todayLocal()} />}<DeleteExpense id={e.id} /></div>}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Panel>
      {canWrite && <aside><Panel><PanelHeader title="Lançar despesa" /><ExpenseForm today={todayLocal()} /></Panel></aside>}
    </div>
  );
}
