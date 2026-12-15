// Relatórios: regras puras (período, rateio e CSV). Funciona no servidor e no cliente.
import { isMonth, shiftMonth } from "@/lib/finance";

export const MAX_MONTHS = 24;

/** Período em meses inteiros. Sem período válido, usa os últimos 6 meses. */
export function reportPeriod(de: unknown, ate: unknown, current: string) {
  let to = isMonth(ate) ? ate : current;
  let from = isMonth(de) ? de : shiftMonth(to, -5);
  if (from > to) [from, to] = [to, from];
  if (from < shiftMonth(to, 1 - MAX_MONTHS)) from = shiftMonth(to, 1 - MAX_MONTHS);
  const months: string[] = [];
  for (let m = from; m <= to; m = shiftMonth(m, 1)) months.push(m);
  return { from, to, months };
}

/**
 * Reparte um valor recebido entre procedimentos, na proporção do preço de cada um.
 * Trabalha em centavos e o resto vai para as maiores frações: a soma sempre bate com o valor.
 */
export function allocate(amount: number, weights: number[]) {
  const total = weights.reduce((s, w) => s + w, 0);
  if (!weights.length || total <= 0) return weights.map(() => 0);
  const cents = Math.round(amount * 100);
  const exact = weights.map((w) => (cents * w) / total);
  const out = exact.map(Math.floor);
  let rest = cents - out.reduce((s, v) => s + v, 0);
  const order = exact.map((v, i) => ({ i, f: v - Math.floor(v) })).sort((a, b) => b.f - a.f);
  for (const { i } of order) {
    if (rest <= 0) break;
    out[i]++;
    rest--;
  }
  return out.map((v) => v / 100);
}

export type Cell = string | number;
export type ReportColumn = { label: string; type: "text" | "money" | "int" | "percent" };
export type Report = {
  key: string;
  title: string;
  /** Como o número é calculado, em uma frase. */
  note: string;
  columns: ReportColumn[];
  rows: Cell[][];
  total?: Cell[];
  /** Link de cada linha, na mesma ordem de rows. */
  hrefs?: string[];
  empty: string;
};

/** CSV para o Excel em português: separado por ponto e vírgula, com vírgula decimal. */
export function toCsv(r: Pick<Report, "columns" | "rows" | "total">) {
  const cell = (v: Cell, type: ReportColumn["type"]) => {
    if (typeof v === "number") return type === "int" ? String(v) : v.toFixed(type === "money" ? 2 : 1).replace(".", ",");
    // Texto que começa com =, +, - ou @ viraria fórmula ao abrir na planilha
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[";\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const line = (row: Cell[]) => row.map((v, i) => cell(v, r.columns[i].type)).join(";");
  return "\uFEFF" + [r.columns.map((c) => cell(c.label, "text")).join(";"), ...r.rows.map(line), ...(r.total ? [line(r.total)] : [])].join("\r\n") + "\r\n";
}
