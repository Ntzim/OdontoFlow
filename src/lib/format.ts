// Formatação e validação de dados brasileiros. Funciona no servidor e no cliente.

export const onlyDigits = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "");

export function isValidCpf(value: string) {
  const cpf = onlyDigits(value);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const calc = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(cpf[9]) && calc(10) === Number(cpf[10]);
}

export function formatCpf(value?: string | null) {
  const d = onlyDigits(value);
  if (d.length !== 11) return value ?? "";
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function formatPhone(value?: string | null) {
  const d = onlyDigits(value);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return value ?? "";
}

export function formatCep(value?: string | null) {
  const d = onlyDigits(value);
  if (d.length !== 8) return value ?? "";
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}

// Máscaras progressivas, para usar enquanto a pessoa digita
export function maskCpf(v: string) {
  const d = onlyDigits(v).slice(0, 11);
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 9)].filter(Boolean).join(".") + (d.length > 9 ? `-${d.slice(9)}` : "");
}
export function maskPhone(v: string) {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length < 3) return d;
  const cut = d.length > 10 ? 7 : 6;
  return `(${d.slice(0, 2)}) ${d.length > cut ? `${d.slice(2, cut)}-${d.slice(cut)}` : d.slice(2)}`;
}
export function maskCep(v: string) {
  const d = onlyDigits(v).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

/** plural(2, "conta", "contas") → "2 contas" */
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const TZ = "America/Sao_Paulo";

export function formatDate(value?: Date | string | null, opts?: Intl.DateTimeFormatOptions) {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleDateString("pt-BR", { timeZone: TZ, ...opts });
}

/** Datas guardadas como @db.Date chegam em UTC à meia-noite: formatar em UTC evita "voltar um dia". */
export function formatDateOnly(value?: Date | string | null) {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleDateString("pt-BR", { timeZone: "UTC" });
}

export function formatDateTime(value?: Date | string | null) {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString("pt-BR", { timeZone: TZ, dateStyle: "short", timeStyle: "short" });
}

export function formatTime(value?: Date | string | null) {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleTimeString("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
}

export function formatMoney(value: number | string | { toString(): string } | null | undefined) {
  const n = typeof value === "number" ? value : Number(value?.toString() ?? 0);
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function ageFrom(birth?: Date | string | null, now = new Date()) {
  if (!birth) return null;
  const b = typeof birth === "string" ? new Date(birth) : birth;
  let age = now.getUTCFullYear() - b.getUTCFullYear();
  const m = now.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < b.getUTCDate())) age--;
  return age;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter((p) => p.length > 2 || /^[A-ZÀ-Ú]/.test(p));
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

/** "2026-12-14" → Date em UTC meia-noite (para campos @db.Date). */
export function parseDateOnly(value?: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00.000Z`);
  // 30/02 não existe: o JavaScript viraria para 02/03 sem avisar
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value ? null : d;
}

/** Date → "2026-12-14" (para preencher <input type="date">). */
export function toDateInput(value?: Date | string | null) {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toISOString().slice(0, 10);
}

export function numberToWordsBRL(value: number) {
  // Valor por extenso para contratos e recibos (até 999.999.999,99)
  const u = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
  const d = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
  const c = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
  const upTo999 = (n: number): string => {
    if (n === 0) return "";
    if (n === 100) return "cem";
    const parts: string[] = [];
    const h = Math.floor(n / 100);
    const rest = n % 100;
    if (h) parts.push(c[h]);
    if (rest < 20) {
      if (rest) parts.push(u[rest]);
    } else {
      const t = Math.floor(rest / 10);
      const o = rest % 10;
      parts.push(o ? `${d[t]} e ${u[o]}` : d[t]);
    }
    return parts.join(" e ");
  };
  const toWords = (n: number): string => {
    if (n === 0) return "zero";
    const millions = Math.floor(n / 1_000_000);
    const thousands = Math.floor((n % 1_000_000) / 1000);
    const rest = n % 1000;
    const out: string[] = [];
    if (millions) out.push(millions === 1 ? "um milhão" : `${upTo999(millions)} milhões`);
    if (thousands) out.push(thousands === 1 ? "mil" : `${upTo999(thousands)} mil`);
    if (rest) out.push(upTo999(rest));
    if (out.length > 1 && rest && (rest < 100 || rest % 100 === 0)) {
      const last = out.pop()!;
      return `${out.join(", ")} e ${last}`;
    }
    return out.join(" ");
  };
  const reais = Math.floor(value);
  const cents = Math.round((value - reais) * 100);
  const parts: string[] = [];
  if (reais) parts.push(`${toWords(reais)} ${reais === 1 ? "real" : "reais"}`);
  if (cents) parts.push(`${toWords(cents)} ${cents === 1 ? "centavo" : "centavos"}`);
  return parts.length ? parts.join(" e ") : "zero real";
}
