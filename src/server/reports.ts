import "server-only";
import { db } from "@/lib/db";
import { APPT_STATUS, todayLocal, type ApptStatus } from "@/lib/agenda";
import { CATEGORY_LABEL, monthLabel, receivableBalance, round2 } from "@/lib/finance";
import { formatDateOnly, parseDateOnly, toDateInput } from "@/lib/format";
import { allocate, type Report } from "@/lib/reports";
import { itemTotal } from "@/lib/treatment";
import { monthBounds } from "@/server/finance";

export const REPORT_KEYS = ["mensal", "procedimentos", "despesas", "receber", "pacientes", "consultas"] as const;
export type ReportKey = (typeof REPORT_KEYS)[number];
export const isReportKey = (v: unknown): v is ReportKey => REPORT_KEYS.includes(v as ReportKey);

const monthKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
const sum = (l: number[]) => round2(l.reduce((s, v) => s + v, 0));
const addTo = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Todos os relatórios do período. Uma leitura só alimenta a tela e as exportações. */
export async function getReports(clinicId: string, months: string[]) {
  const first = monthBounds(months[0]);
  const last = monthBounds(months[months.length - 1]);
  const instants = { gte: first.start, lt: last.end };
  const today = todayLocal();
  const payments = { select: { amount: true, cancelledAt: true } };

  const [billed, received, paidExpenses, open, dueAll, appts, newPatients] = await Promise.all([
    db.receivable.findMany({ where: { clinicId, status: { not: "CANCELLED" }, dueDate: { gte: first.startD, lt: last.endD } }, select: { patientId: true, amount: true, discount: true, dueDate: true } }),
    db.payment.findMany({
      where: { clinicId, cancelledAt: null, paidAt: instants },
      select: {
        patientId: true, amount: true, paidAt: true,
        receivable: { select: { description: true, treatmentPlan: { select: { chosenOptionId: true, options: { select: { id: true, items: { select: { description: true, unitPrice: true, quantity: true, discount: true, procedure: { select: { name: true } } } } } } } } } },
      },
    }),
    db.expense.findMany({ where: { clinicId, paidAt: instants }, select: { amount: true, paidAt: true, category: true } }),
    db.receivable.findMany({ where: { clinicId, status: { in: ["OPEN", "PARTIAL"] } }, orderBy: { dueDate: "asc" }, select: { id: true, patientId: true, description: true, amount: true, discount: true, dueDate: true, payments, patient: { select: { fullName: true } } } }),
    // tudo que já venceu, pago ou não: base da taxa de inadimplência
    db.receivable.findMany({ where: { clinicId, status: { not: "CANCELLED" }, dueDate: { lt: parseDateOnly(today)! } }, select: { amount: true, discount: true, payments } }),
    db.appointment.findMany({ where: { clinicId, startAt: instants }, select: { status: true, startAt: true } }),
    db.patient.findMany({ where: { clinicId, createdAt: instants }, select: { createdAt: true } }),
  ]);

  // 1. Resultado mensal
  const by = { billed: new Map<string, number>(), received: new Map<string, number>(), spent: new Map<string, number>() };
  for (const r of billed) addTo(by.billed, toDateInput(r.dueDate).slice(0, 7), Number(r.amount) - Number(r.discount));
  for (const p of received) addTo(by.received, monthKey(p.paidAt), Number(p.amount));
  for (const e of paidExpenses) addTo(by.spent, monthKey(e.paidAt!), Number(e.amount));
  const series = months.map((m) => {
    const b = round2(by.billed.get(m) ?? 0), r = round2(by.received.get(m) ?? 0), s = round2(by.spent.get(m) ?? 0);
    return { ym: m, billed: b, received: r, spent: s, profit: round2(r - s) };
  });
  const totals = { billed: sum(series.map((s) => s.billed)), received: sum(series.map((s) => s.received)), spent: sum(series.map((s) => s.spent)), profit: sum(series.map((s) => s.profit)) };

  // 2. Receitas por procedimento
  const proc = new Map<string, { value: number; count: number }>();
  const addProc = (name: string, value: number) => {
    const x = proc.get(name) ?? { value: 0, count: 0 };
    proc.set(name, { value: x.value + value, count: x.count + 1 });
  };
  for (const p of received) {
    const plan = p.receivable?.treatmentPlan;
    const items = plan?.options.find((o) => o.id === plan.chosenOptionId)?.items ?? [];
    const weights = items.map((i) => Math.max(0, itemTotal(i)));
    if (weights.some((w) => w > 0)) allocate(Number(p.amount), weights).forEach((v, i) => v > 0 && addProc(items[i].procedure?.name ?? items[i].description, v));
    else addProc(p.receivable?.description.replace(/ – parcela \d+\/\d+$/, "") ?? "Sem cobrança vinculada", Number(p.amount));
  }
  const procRows = [...proc].sort((a, b) => b[1].value - a[1].value).map(([k, v]) => [k, v.count, round2(v.value), totals.received ? round2((v.value / totals.received) * 100) : 0]);

  // 3. Despesas por categoria
  const cat = new Map<string, number>();
  for (const e of paidExpenses) addTo(cat, CATEGORY_LABEL[e.category] ?? e.category, Number(e.amount));
  const catRows = [...cat].sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, round2(v), totals.spent ? round2((v / totals.spent) * 100) : 0]);

  // 4. Contas a receber e inadimplência (posição de hoje)
  const openRows = open.map((r) => {
    const due = toDateInput(r.dueDate);
    return { ...r, due, balance: receivableBalance(r).balance, late: due < today ? Math.round((Date.parse(today) - Date.parse(due)) / 86_400_000) : 0 };
  });
  const overdue = sum(openRows.filter((r) => r.late > 0).map((r) => r.balance));
  const matured = sum(dueAll.map((r) => receivableBalance(r).due));
  const aging = [
    ["A vencer", (d: number) => d === 0],
    ["Até 30 dias de atraso", (d: number) => d >= 1 && d <= 30],
    ["31 a 60 dias", (d: number) => d >= 31 && d <= 60],
    ["Mais de 60 dias", (d: number) => d > 60],
  ].map(([label, f]) => ({ label: label as string, value: sum(openRows.filter((r) => (f as (d: number) => boolean)(r.late)).map((r) => r.balance)) }));

  // 5. Por paciente
  const pat = new Map<string, { billed: number; received: number; open: number; late: number }>();
  const row = (id: string) => pat.get(id) ?? pat.set(id, { billed: 0, received: 0, open: 0, late: 0 }).get(id)!;
  for (const r of billed) row(r.patientId).billed += Number(r.amount) - Number(r.discount);
  for (const p of received) row(p.patientId).received += Number(p.amount);
  for (const r of openRows) {
    row(r.patientId).open += r.balance;
    if (r.late) row(r.patientId).late += r.balance;
  }
  const names = new Map((await db.patient.findMany({ where: { clinicId, id: { in: [...pat.keys()] } }, select: { id: true, fullName: true } })).map((p) => [p.id, p.fullName]));
  const patients = [...pat].sort((a, b) => b[1].received - a[1].received || (names.get(a[0]) ?? "").localeCompare(names.get(b[0]) ?? "", "pt-BR"));

  // 6. Consultas
  const statuses = Object.keys(APPT_STATUS) as ApptStatus[];
  const count = (m: string, s: ApptStatus) => appts.filter((a) => a.status === s && monthKey(a.startAt) === m).length;
  const apptRows = months.map((m) => [capital(monthLabel(m)), ...statuses.map((s) => count(m, s)), newPatients.filter((p) => monthKey(p.createdAt) === m).length]);
  const done = appts.filter((a) => a.status === "COMPLETED").length;
  const missed = appts.filter((a) => a.status === "NO_SHOW").length;

  const money = (label: string) => ({ label, type: "money" as const });
  const int = (label: string) => ({ label, type: "int" as const });
  const text = (label: string) => ({ label, type: "text" as const });
  const pct = (label: string) => ({ label, type: "percent" as const });
  const reports: Record<ReportKey, Report> = {
    mensal: {
      key: "mensal", title: "Resultado mensal", empty: "Sem movimento no período.",
      note: "Faturamento é o que foi cobrado com vencimento no mês; recebido é o que entrou. O lucro operacional é estimado: recebido menos despesas pagas.",
      columns: [text("Mês"), money("Faturamento"), money("Recebido"), money("Despesas pagas"), money("Lucro estimado")],
      rows: series.map((s) => [capital(monthLabel(s.ym)), s.billed, s.received, s.spent, s.profit]),
      total: ["Total", totals.billed, totals.received, totals.spent, totals.profit],
    },
    procedimentos: {
      key: "procedimentos", title: "Receitas por procedimento", empty: "Nenhum pagamento no período.",
      note: "Valores recebidos. Nos planos de tratamento, cada pagamento é rateado entre os procedimentos aprovados, na proporção do preço.",
      columns: [text("Procedimento"), int("Pgtos."), money("Recebido"), pct("%")],
      rows: procRows, total: procRows.length ? ["Total", received.length, totals.received, 100] : undefined,
    },
    despesas: {
      key: "despesas", title: "Despesas por categoria", empty: "Nenhuma despesa paga no período.",
      note: "Despesas pagas no período.",
      columns: [text("Categoria"), money("Pago"), pct("%")],
      rows: catRows, total: catRows.length ? ["Total", totals.spent, 100] : undefined,
    },
    receber: {
      key: "receber", title: "Contas a receber e inadimplência", empty: "Nenhuma conta em aberto.",
      note: "Posição de hoje, com o saldo de todas as contas em aberto, inclusive de fora do período.",
      columns: [text("Paciente"), text("Cobrança"), text("Vencimento"), int("Dias de atraso"), money("Saldo")],
      rows: openRows.map((r) => [r.patient.fullName, r.description, formatDateOnly(r.dueDate), r.late, r.balance]),
      total: openRows.length ? ["Total", "", "", "", sum(openRows.map((r) => r.balance))] : undefined,
      hrefs: openRows.map((r) => `/financeiro/receber/${r.id}`),
    },
    pacientes: {
      key: "pacientes", title: "Financeiro por paciente", empty: "Nenhum paciente com movimento.",
      note: "Cobrado e recebido no período; em aberto e vencido são a posição de hoje. O nome abre o histórico completo.",
      columns: [text("Paciente"), money("Cobrado"), money("Recebido"), money("Em aberto"), money("Vencido")],
      rows: patients.map(([id, v]) => [names.get(id) ?? "—", round2(v.billed), round2(v.received), round2(v.open), round2(v.late)]),
      total: patients.length ? ["Total", ...(["billed", "received", "open", "late"] as const).map((k) => sum(patients.map(([, v]) => v[k])))] : undefined,
      hrefs: patients.map(([id]) => `/pacientes/${id}/financeiro`),
    },
    consultas: {
      key: "consultas", title: "Consultas e novos pacientes", empty: "Sem consultas no período.",
      note: "Consultas pela data marcada; pacientes novos pela data do cadastro.",
      columns: [text("Mês"), ...statuses.map((s) => int(APPT_STATUS[s].label)), int("Pacientes novos")],
      rows: apptRows,
      total: ["Total", ...statuses.map((_, i) => apptRows.reduce((s, r) => s + Number(r[i + 1]), 0)), newPatients.length],
    },
  };

  return {
    reports, series, totals, aging, overdue,
    defaultRate: matured ? round2((overdue / matured) * 100) : 0,
    noShowRate: done + missed ? round2((missed / (done + missed)) * 100) : 0,
  };
}
