// Financeiro: rótulos e contas. Funciona no servidor e no cliente.
//
// Definições usadas em todas as telas (não misturar):
//  • Faturamento  = valores cobrados (contas a receber) com vencimento no período, sem os cancelados.
//  • Recebido     = pagamentos que efetivamente entraram no período, sem os estornados.
//  • A receber    = saldo ainda não pago das contas em aberto.
//  • Lucro (caixa) = recebido − despesas pagas no período.
import type { Tone } from "@/components/ui";

export const RECEIVABLE_STATUS: Record<string, { label: string; tone: Tone }> = {
  OPEN: { label: "Em aberto", tone: "neutro" },
  PARTIAL: { label: "Pago em parte", tone: "aviso" },
  PAID: { label: "Pago", tone: "ok" },
  CANCELLED: { label: "Cancelado", tone: "neutro" },
};

export const PAYMENT_METHODS = [
  { key: "PIX", label: "Pix" },
  { key: "CASH", label: "Dinheiro" },
  { key: "CREDIT_CARD", label: "Cartão de crédito" },
  { key: "DEBIT_CARD", label: "Cartão de débito" },
  { key: "TRANSFER", label: "Transferência" },
  { key: "OTHER", label: "Outro" },
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]["key"];
export const METHOD_LABEL = Object.fromEntries(PAYMENT_METHODS.map((m) => [m.key, m.label])) as Record<string, string>;
export const isPaymentMethod = (v: unknown): v is PaymentMethod => PAYMENT_METHODS.some((m) => m.key === v);

export const EXPENSE_CATEGORIES = [
  { key: "RENT", label: "Aluguel" },
  { key: "DENTAL_MATERIALS", label: "Materiais odontológicos" },
  { key: "LABORATORY", label: "Laboratório (prótese)" },
  { key: "EQUIPMENT", label: "Equipamentos" },
  { key: "MAINTENANCE", label: "Manutenção" },
  { key: "MARKETING", label: "Marketing" },
  { key: "UTILITIES", label: "Água, luz, internet" },
  { key: "TAXES", label: "Impostos e taxas" },
  { key: "OTHER", label: "Outras" },
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]["key"];
export const CATEGORY_LABEL = Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c.key, c.label])) as Record<string, string>;
export const isExpenseCategory = (v: unknown): v is ExpenseCategory => EXPENSE_CATEGORIES.some((c) => c.key === v);

type Num = number | string | { toString(): string } | null | undefined;
const n = (v: Num) => (v == null ? 0 : typeof v === "number" ? v : Number(v.toString()));
export const round2 = (v: number) => Math.round(v * 100) / 100;

/** Valor devido (já com desconto), quanto foi pago (sem estornos) e o saldo. */
export function receivableBalance(r: { amount: Num; discount: Num; payments: { amount: Num; cancelledAt?: Date | string | null }[] }) {
  const due = round2(n(r.amount) - n(r.discount));
  const paid = round2(r.payments.filter((p) => !p.cancelledAt).reduce((s, p) => s + n(p.amount), 0));
  return { due, paid, balance: round2(Math.max(0, due - paid)) };
}

/** Situação que a conta deve ter a partir dos pagamentos (cancelada continua cancelada). */
export function statusFromPayments(current: string, due: number, paid: number) {
  if (current === "CANCELLED") return "CANCELLED";
  if (paid <= 0) return "OPEN";
  return paid + 0.004 >= due ? "PAID" : "PARTIAL";
}

const MONTHS_FULL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export const isMonth = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

/** "2026-12" + delta → "2027-01". */
export function shiftMonth(ym: string, delta: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(ym: string, short = false) {
  const [y, m] = ym.split("-").map(Number);
  return short ? `${MONTHS[m - 1]}` : `${MONTHS_FULL[m - 1]} de ${y}`;
}
