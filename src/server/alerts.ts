import "server-only";
import { db } from "@/lib/db";
import { formatTime, formatMoney } from "@/lib/format";
import { receivableBalance } from "@/lib/finance";
import type { AlertItem } from "@/components/shell/notifications";

/** Limites do dia no fuso de São Paulo, em UTC. */
export function dayBounds(date = new Date()) {
  const sp = new Date(date.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const offset = date.getTime() - sp.getTime();
  const start = new Date(sp.getFullYear(), sp.getMonth(), sp.getDate()).getTime() + offset;
  return { start: new Date(start), end: new Date(start + 86_400_000) };
}

/** Hoje (data local) como Date UTC meia-noite, para comparar com campos @db.Date. */
export function todayDateOnly() {
  const s = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return new Date(`${s}T00:00:00.000Z`);
}

export async function getAlerts(clinicId: string): Promise<AlertItem[]> {
  const { start, end } = dayBounds();
  const today = todayDateOnly();
  const in30 = new Date(today.getTime() + 30 * 86_400_000);

  const [unconfirmed, reviews, products, lots, overdue] = await Promise.all([
    db.appointment.findMany({
      where: { clinicId, startAt: { gte: start, lt: end }, status: "SCHEDULED" },
      include: { patient: { select: { fullName: true } } },
      orderBy: { startAt: "asc" },
      take: 10,
    }),
    db.patient.count({ where: { clinicId, nextReviewAt: { lte: today }, status: { in: ["ACTIVE", "DISCHARGED", "IN_TREATMENT"] } } }),
    db.product.findMany({ where: { clinicId, active: true, minStock: { gt: 0 } }, select: { id: true, name: true, quantity: true, minStock: true } }),
    db.stockLot.findMany({
      where: { product: { clinicId, active: true }, expiresAt: { lte: in30 }, quantity: { gt: 0 } },
      include: { product: { select: { name: true } } },
      take: 10,
    }),
    db.receivable.findMany({
      where: { clinicId, status: { in: ["OPEN", "PARTIAL"] }, dueDate: { lt: today } },
      select: { amount: true, discount: true, payments: { select: { amount: true, cancelledAt: true } } },
    }),
  ]);

  const alerts: AlertItem[] = [];
  for (const a of unconfirmed) {
    alerts.push({ id: `ap-${a.id}`, title: `Confirmar ${a.patient.fullName}`, detail: `Consulta hoje às ${formatTime(a.startAt)}`, href: `/agenda/${a.id}`, tone: "info" });
  }
  if (reviews > 0) {
    alerts.push({ id: "reviews", title: `${reviews} ${reviews === 1 ? "retorno pendente" : "retornos pendentes"}`, detail: "Pacientes com revisão vencida", href: "/pacientes?filtro=retorno", tone: "aviso" });
  }
  for (const p of products.filter((p) => Number(p.quantity) <= Number(p.minStock))) {
    alerts.push({ id: `st-${p.id}`, title: `Estoque baixo: ${p.name}`, detail: `Restam ${Number(p.quantity)}`, href: `/estoque/${p.id}`, tone: "aviso" });
  }
  for (const l of lots) {
    const expired = l.expiresAt! < today;
    alerts.push({ id: `lot-${l.id}`, title: `${expired ? "Vencido" : "Vence em breve"}: ${l.product.name}`, detail: `Lote ${l.lot ?? "sem número"}`, href: `/estoque/${l.productId}`, tone: expired ? "erro" : "aviso" });
  }
  if (overdue.length > 0) {
    alerts.push({ id: "overdue", title: `${overdue.length} ${overdue.length === 1 ? "parcela vencida" : "parcelas vencidas"}`, detail: `Total de ${formatMoney(overdue.reduce((s, r) => s + receivableBalance(r).balance, 0))}`, href: "/financeiro/receber?situacao=vencidas", tone: "erro" });
  }
  return alerts;
}
