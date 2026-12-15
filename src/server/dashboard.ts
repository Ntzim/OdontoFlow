import "server-only";
import { db } from "@/lib/db";
import { dayBounds, todayDateOnly } from "@/server/alerts";
import { receivableBalance } from "@/lib/finance";

const TZ = "America/Sao_Paulo";
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MONTHS_FULL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Ano e mês (0–11) atuais em São Paulo. */
function nowYM() {
  const s = new Date().toLocaleDateString("en-CA", { timeZone: TZ }); // 2026-12-14
  const [y, m] = s.split("-").map(Number);
  return { y, m: m - 1 };
}

/** Início do mês (meia-noite em SP, -03:00) como instante UTC. */
function monthStart(y: number, m: number) {
  const yy = y + Math.floor(m / 12);
  const mm = ((m % 12) + 12) % 12;
  return new Date(Date.UTC(yy, mm, 1, 3, 0, 0));
}
/** Para campos @db.Date: primeiro dia do mês em UTC. */
function monthStartDateOnly(y: number, m: number) {
  const yy = y + Math.floor(m / 12);
  const mm = ((m % 12) + 12) % 12;
  return new Date(Date.UTC(yy, mm, 1));
}

export async function getDashboard(clinicId: string) {
  const { y, m } = nowYM();
  const { start: dayStart, end: dayEnd } = dayBounds();
  const today = todayDateOnly();
  const weekday = (today.getUTCDay() + 6) % 7; // segunda = 0
  const weekStart = new Date(dayStart.getTime() - weekday * 86_400_000);
  const weekEnd = new Date(weekStart.getTime() + 7 * 86_400_000);
  const mStart = monthStart(y, m);
  const mEnd = monthStart(y, m + 1);
  const mStartD = monthStartDateOnly(y, m);
  const mEndD = monthStartDateOnly(y, m + 1);
  const sixStart = monthStart(y, m - 5);
  const ninetyAgo = new Date(dayStart.getTime() - 90 * 86_400_000);
  const in7 = new Date(today.getTime() + 7 * 86_400_000);

  const [
    totalPatients, newPatientsMonth, apptToday, apptWeek, inTreatment, plansCompleted, pendingReturns,
    attended90, noShow90, billedMonth, receivedMonth, openReceivables, paidOnOpen,
    upcoming, todayList, overdueOpen, drafts, latestPatients, latestEvolutions, returnAlerts, paymentsSix, patientsSix, monthAppointments,
  ] = await Promise.all([
    db.patient.count({ where: { clinicId, status: { not: "LEAD" } } }),
    db.patient.count({ where: { clinicId, createdAt: { gte: mStart, lt: mEnd }, status: { not: "LEAD" } } }),
    db.appointment.count({ where: { clinicId, startAt: { gte: dayStart, lt: dayEnd }, status: { not: "CANCELLED" } } }),
    db.appointment.count({ where: { clinicId, startAt: { gte: weekStart, lt: weekEnd }, status: { not: "CANCELLED" } } }),
    db.patient.count({ where: { clinicId, status: "IN_TREATMENT" } }),
    db.treatmentPlan.count({ where: { clinicId, status: "COMPLETED" } }),
    db.patient.count({ where: { clinicId, nextReviewAt: { lte: today }, status: { not: "INACTIVE" } } }),
    db.appointment.count({ where: { clinicId, startAt: { gte: ninetyAgo, lt: dayStart }, status: "COMPLETED" } }),
    db.appointment.count({ where: { clinicId, startAt: { gte: ninetyAgo, lt: dayStart }, status: "NO_SHOW" } }),
    // Faturamento do mês: valores cobrados com vencimento no mês (contratado), sem os cancelados
    db.receivable.aggregate({ where: { clinicId, dueDate: { gte: mStartD, lt: mEndD }, status: { not: "CANCELLED" } }, _sum: { amount: true, discount: true } }),
    // Recebido no mês: dinheiro que efetivamente entrou
    db.payment.aggregate({ where: { clinicId, paidAt: { gte: mStart, lt: mEnd }, cancelledAt: null }, _sum: { amount: true } }),
    // Pendente: tudo o que está em aberto (de qualquer mês)
    db.receivable.aggregate({ where: { clinicId, status: { in: ["OPEN", "PARTIAL"] } }, _sum: { amount: true, discount: true } }),
    db.payment.aggregate({ where: { clinicId, cancelledAt: null, receivable: { status: { in: ["OPEN", "PARTIAL"] } } }, _sum: { amount: true } }),
    db.appointment.findMany({
      where: { clinicId, startAt: { gte: dayEnd }, status: { in: ["SCHEDULED", "CONFIRMED"] } },
      include: { patient: { select: { id: true, fullName: true } }, procedure: { select: { name: true } } },
      orderBy: { startAt: "asc" },
      take: 5,
    }),
    db.appointment.findMany({
      where: { clinicId, startAt: { gte: dayStart, lt: dayEnd }, status: { not: "CANCELLED" } },
      include: { patient: { select: { id: true, fullName: true } }, procedure: { select: { name: true } } },
      orderBy: { startAt: "asc" },
    }),
    db.receivable.findMany({ where: { clinicId, status: { in: ["OPEN", "PARTIAL"] }, dueDate: { lt: today } }, select: { amount: true, discount: true, payments: { select: { amount: true, cancelledAt: true } } } }),
    db.patient.count({ where: { clinicId, evolutions: { some: { status: "DRAFT" } } } }),
    db.patient.findMany({ where: { clinicId }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, fullName: true, recordNumber: true, createdAt: true } }),
    db.evolution.findMany({
      where: { clinicId, status: "FINALIZED" },
      orderBy: { performedAt: "desc" },
      take: 5,
      select: { id: true, procedure: true, performedAt: true, patient: { select: { id: true, fullName: true } } },
    }),
    db.patient.findMany({
      where: { clinicId, nextReviewAt: { lte: in7 }, status: { not: "INACTIVE" } },
      orderBy: { nextReviewAt: "asc" },
      take: 6,
      select: { id: true, fullName: true, nextReviewAt: true, whatsapp: true, phone: true },
    }),
    db.payment.findMany({ where: { clinicId, paidAt: { gte: sixStart, lt: mEnd }, cancelledAt: null }, select: { paidAt: true, amount: true } }),
    db.patient.findMany({ where: { clinicId, createdAt: { gte: sixStart, lt: mEnd }, status: { not: "LEAD" } }, select: { createdAt: true } }),
    db.appointment.findMany({ where: { clinicId, startAt: { gte: mStart, lt: mEnd }, status: { not: "CANCELLED" } }, select: { startAt: true } }),
  ]);

  // Séries dos últimos 6 meses
  const monthKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ }).slice(0, 7);
  const months = Array.from({ length: 6 }, (_, i) => {
    const mm = m - 5 + i;
    const yy = y + Math.floor(mm / 12);
    const idx = ((mm % 12) + 12) % 12;
    return { key: `${yy}-${String(idx + 1).padStart(2, "0")}`, label: MONTHS[idx], full: `${MONTHS_FULL[idx]} de ${yy}` };
  });
  const revenue = new Map<string, number>();
  for (const p of paymentsSix) revenue.set(monthKey(p.paidAt), (revenue.get(monthKey(p.paidAt)) ?? 0) + Number(p.amount));
  const newPts = new Map<string, number>();
  for (const p of patientsSix) newPts.set(monthKey(p.createdAt), (newPts.get(monthKey(p.createdAt)) ?? 0) + 1);

  const busyDays = new Set(monthAppointments.map((a) => Number(a.startAt.toLocaleDateString("en-CA", { timeZone: TZ }).slice(8, 10))));
  const decided = attended90 + noShow90;

  const billed = Number(billedMonth._sum.amount ?? 0) - Number(billedMonth._sum.discount ?? 0);
  const pending = Number(openReceivables._sum.amount ?? 0) - Number(openReceivables._sum.discount ?? 0) - Number(paidOnOpen._sum.amount ?? 0);

  return {
    monthLabel: `${MONTHS_FULL[m]} de ${y}`,
    stats: {
      totalPatients,
      newPatientsMonth,
      apptToday,
      apptWeek,
      inTreatment,
      plansCompleted,
      pendingReturns,
      noShowRate: decided ? noShow90 / decided : null,
      noShowBase: decided,
      billed,
      received: Number(receivedMonth._sum.amount ?? 0),
      pending: Math.max(0, pending),
      overdue: overdueOpen.reduce((sum, r) => sum + receivableBalance(r).balance, 0),
      overdueCount: overdueOpen.length,
      drafts,
    },
    today: todayList,
    upcoming,
    latestPatients,
    latestEvolutions,
    returnAlerts,
    revenueSeries: months.map((mo) => ({ ...mo, value: revenue.get(mo.key) ?? 0 })),
    patientSeries: months.map((mo) => ({ ...mo, value: newPts.get(mo.key) ?? 0 })),
    calendar: { year: y, month: m, today: Number(today.toISOString().slice(8, 10)), busyDays: [...busyDays] },
  };
}
