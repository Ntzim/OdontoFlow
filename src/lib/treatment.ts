// Planos de tratamento: situações, transições e contas. Funciona no servidor e no cliente.
import type { Tone } from "@/components/ui";

export type PlanStatus = "DRAFT" | "PRESENTED" | "APPROVED" | "IN_PROGRESS" | "COMPLETED" | "REJECTED" | "CANCELLED";

export const PLAN_STATUS: Record<PlanStatus, { label: string; tone: Tone; hint: string }> = {
  DRAFT: { label: "Em elaboração", tone: "neutro", hint: "Monte as opções e apresente ao paciente." },
  PRESENTED: { label: "Apresentado", tone: "info", hint: "Aguardando a decisão do paciente." },
  APPROVED: { label: "Aprovado", tone: "marca", hint: "Opção escolhida. Agende as sessões." },
  IN_PROGRESS: { label: "Em andamento", tone: "aviso", hint: "Tratamento sendo executado." },
  COMPLETED: { label: "Concluído", tone: "ok", hint: "Tratamento finalizado." },
  REJECTED: { label: "Recusado", tone: "erro", hint: "O paciente não aprovou o plano." },
  CANCELLED: { label: "Cancelado", tone: "neutro", hint: "Plano encerrado sem conclusão." },
};

export const PLAN_STATUSES = Object.keys(PLAN_STATUS) as PlanStatus[];

/** Transições permitidas por botão simples. A aprovação tem ação própria (escolhe a opção e gera as parcelas). */
export const PLAN_NEXT: Record<PlanStatus, PlanStatus[]> = {
  DRAFT: ["PRESENTED", "CANCELLED"],
  PRESENTED: ["DRAFT", "REJECTED", "CANCELLED"],
  APPROVED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  REJECTED: ["DRAFT"],
  CANCELLED: [],
};

export const PLAN_ACTION_LABEL: Partial<Record<PlanStatus, string>> = {
  PRESENTED: "Marcar como apresentado",
  DRAFT: "Voltar para edição",
  REJECTED: "Paciente recusou",
  CANCELLED: "Cancelar plano",
  IN_PROGRESS: "Iniciar tratamento",
  COMPLETED: "Concluir tratamento",
};

/** Opções e itens só mudam antes da aprovação. Depois disso, o que foi aprovado fica como está. */
export const isPlanEditable = (s: string) => s === "DRAFT" || s === "PRESENTED";

type Num = number | string | { toString(): string };
const n = (v: Num | null | undefined) => (v == null ? 0 : typeof v === "number" ? v : Number(v.toString()));
const round2 = (v: number) => Math.round(v * 100) / 100;

export type ItemLike = { unitPrice: Num; quantity: number; discount: Num };

export function itemTotal(it: ItemLike) {
  return round2(n(it.unitPrice) * it.quantity - n(it.discount));
}

export function optionTotals(o: { discount: Num; items: ItemLike[] }) {
  const gross = round2(o.items.reduce((s, it) => s + n(it.unitPrice) * it.quantity, 0));
  const itemDiscounts = round2(o.items.reduce((s, it) => s + n(it.discount), 0));
  const discount = n(o.discount);
  return { gross, itemDiscounts, discount, total: round2(gross - itemDiscounts - discount) };
}

/** Divide um valor em parcelas iguais; os centavos que sobram vão para a primeira. */
export function splitInstallments(total: number, count: number) {
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / count);
  const rest = cents - base * count;
  return Array.from({ length: count }, (_, i) => (base + (i === 0 ? rest : 0)) / 100);
}

/** "2026-01-31" + 1 mês → "2026-02-28" (não pula para março). */
export function addMonthsIso(iso: string, months: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}
