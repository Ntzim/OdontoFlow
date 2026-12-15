import "server-only";
import { db } from "@/lib/db";
import { localToDate, todayLocal } from "@/lib/agenda";
import { parseDateOnly } from "@/lib/format";
import { monthLabel, receivableBalance, round2, shiftMonth } from "@/lib/finance";

/** Limites do mês: instantes (para pagamentos) e datas (para vencimentos @db.Date). */
export function monthBounds(ym: string) {
  const next = shiftMonth(ym, 1);
  return {
    start: localToDate(`${ym}-01`, "00:00"),
    end: localToDate(`${next}-01`, "00:00"),
    startD: parseDateOnly(`${ym}-01`)!,
    endD: parseDateOnly(`${next}-01`)!,
  };
}

export const currentMonth = () => todayLocal().slice(0, 7);

export async function getFinanceOverview(clinicId: string, ym: string) {
  const { start, end, startD, endD } = monthBounds(ym);
  const today = parseDateOnly(todayLocal())!;
  const sixFrom = monthBounds(shiftMonth(ym, -5)).start;
  const open = { in: ["OPEN", "PARTIAL"] as ("OPEN" | "PARTIAL")[] };
  const withPayments = { payments: { where: { cancelledAt: null }, select: { amount: true, cancelledAt: true } } };

  const [billed, received, byMethod, dueMonth, overdue, expDue, expPaid, paySix, expSix, payments, toPay] = await Promise.all([
    db.receivable.aggregate({ where: { clinicId, dueDate: { gte: startD, lt: endD }, status: { not: "CANCELLED" } }, _sum: { amount: true, discount: true }, _count: true }),
    db.payment.aggregate({ where: { clinicId, paidAt: { gte: start, lt: end }, cancelledAt: null }, _sum: { amount: true }, _count: true }),
    db.payment.groupBy({ by: ["method"], where: { clinicId, paidAt: { gte: start, lt: end }, cancelledAt: null }, _sum: { amount: true } }),
    db.receivable.findMany({ where: { clinicId, dueDate: { gte: startD, lt: endD }, status: open }, include: withPayments }),
    db.receivable.findMany({
      where: { clinicId, dueDate: { lt: today }, status: open },
      include: { ...withPayments, patient: { select: { id: true, fullName: true } } },
      orderBy: { dueDate: "asc" },
    }),
    db.expense.aggregate({ where: { clinicId, dueDate: { gte: startD, lt: endD } }, _sum: { amount: true }, _count: true }),
    db.expense.aggregate({ where: { clinicId, paidAt: { gte: start, lt: end } }, _sum: { amount: true } }),
    db.payment.findMany({ where: { clinicId, paidAt: { gte: sixFrom, lt: end }, cancelledAt: null }, select: { paidAt: true, amount: true } }),
    db.expense.findMany({ where: { clinicId, paidAt: { gte: sixFrom, lt: end } }, select: { paidAt: true, amount: true } }),
    db.payment.findMany({
      where: { clinicId, paidAt: { gte: start, lt: end } },
      orderBy: { paidAt: "desc" },
      take: 12,
      include: { patient: { select: { id: true, fullName: true } }, receivable: { select: { id: true, description: true } } },
    }),
    db.expense.findMany({ where: { clinicId, paidAt: null, dueDate: { lt: endD } }, orderBy: { dueDate: "asc" }, take: 8 }),
  ]);

  const monthKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(ym, i - 5));
  const sum = (rows: { paidAt: Date | null; amount: unknown }[]) => {
    const m = new Map<string, number>();
    for (const r of rows) if (r.paidAt) m.set(monthKey(r.paidAt), (m.get(monthKey(r.paidAt)) ?? 0) + Number(r.amount));
    return m;
  };
  const inS = sum(paySix);
  const outS = sum(expSix);

  const receivedValue = Number(received._sum.amount ?? 0);
  const paidExpenses = Number(expPaid._sum.amount ?? 0);
  const overdueRows = overdue.map((r) => ({ ...r, ...receivableBalance(r) }));

  return {
    label: monthLabel(ym),
    billed: round2(Number(billed._sum.amount ?? 0) - Number(billed._sum.discount ?? 0)),
    billedCount: billed._count,
    received: receivedValue,
    receivedCount: received._count,
    toReceive: round2(dueMonth.reduce((s, r) => s + receivableBalance(r).balance, 0)),
    overdueTotal: round2(overdueRows.reduce((s, r) => s + r.balance, 0)),
    overdue: overdueRows.slice(0, 8),
    overdueCount: overdueRows.length,
    expensesDue: Number(expDue._sum.amount ?? 0),
    expensesPaid: paidExpenses,
    profit: round2(receivedValue - paidExpenses),
    byMethod: byMethod.map((b) => ({ method: b.method, amount: Number(b._sum.amount ?? 0) })).sort((a, b) => b.amount - a.amount),
    series: months.map((m) => ({ ym: m, in: inS.get(m) ?? 0, out: outS.get(m) ?? 0 })),
    payments,
    toPay,
  };
}
