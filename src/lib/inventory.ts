// Estoque: regras puras (validade, saldo e escolha de lotes).
export const UNITS = ["un", "cx", "pct", "fr", "tubo", "seringa", "ml", "g", "par"] as const;
export const MOVE_LABEL: Record<string, string> = { IN: "Entrada", OUT: "Saída", ADJUSTMENT: "Ajuste" };
export const OUT_REASONS = ["Uso em atendimento", "Descarte (vencido)", "Perda ou quebra", "Devolução ao fornecedor", "Outro"] as const;
export const EXPIRY_DAYS = 30;

export const round3 = (v: number) => Math.round(v * 1000) / 1000;
export const fmtQty = (v: number | { toString(): string }) => Number(v.toString()).toLocaleString("pt-BR", { maximumFractionDigits: 3 });

/** Lê "1.500,5", "1500,5" ou "1500". Retorna NaN se não for um número neste formato. */
export function parseQty(v: string | null | undefined) {
  const t = (v ?? "").trim();
  if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,3})?$/.test(t)) return NaN;
  return round3(Number(t.replace(/\./g, "").replace(",", ".")));
}

/** Datas no formato "AAAA-MM-DD". Sem validade informada = não vence. */
export function lotState(expiresAt: string | null, today: string): "expired" | "soon" | "ok" {
  if (!expiresAt) return "ok";
  if (expiresAt < today) return "expired";
  const days = (Date.parse(expiresAt) - Date.parse(today)) / 86_400_000;
  return days <= EXPIRY_DAYS ? "soon" : "ok";
}

export type LotLike = { id: string; expiresAt: string | null; quantity: number };

/**
 * Distribui a saída entre os lotes, usando antes o que vence primeiro (FEFO).
 * Lotes vencidos ficam de fora: só saem quando escolhidos explicitamente, para descarte.
 */
export function pickLots(lots: LotLike[], quantity: number, today: string) {
  const usable = lots
    .filter((l) => l.quantity > 0 && lotState(l.expiresAt, today) !== "expired")
    .sort((a, b) => (a.expiresAt ?? "9999").localeCompare(b.expiresAt ?? "9999"));
  const picks: { id: string; quantity: number }[] = [];
  let left = quantity;
  for (const l of usable) {
    if (left <= 0) break;
    const q = round3(Math.min(l.quantity, left));
    picks.push({ id: l.id, quantity: q });
    left = round3(left - q);
  }
  return { picks, missing: Math.max(0, left), available: round3(usable.reduce((s, l) => s + l.quantity, 0)) };
}
