import { parseDateOnly } from "@/lib/format";
import type { Tone } from "@/components/ui";

// Horário de Brasília. O Brasil não tem horário de verão desde 2019, então o deslocamento é fixo.
export const TZ_OFFSET = "-03:00";
const OFFSET_MS = 3 * 3600_000;

export type ApptStatus = "SCHEDULED" | "CONFIRMED" | "WAITING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "NO_SHOW";

export const APPT_STATUS: Record<ApptStatus, { label: string; tone: Tone; dot: string }> = {
  SCHEDULED: { label: "Agendada", tone: "neutro", dot: "bg-tinta-3" },
  CONFIRMED: { label: "Confirmada", tone: "info", dot: "bg-info" },
  WAITING: { label: "Aguardando", tone: "aviso", dot: "bg-aviso" },
  IN_PROGRESS: { label: "Em atendimento", tone: "agua", dot: "bg-agua-tinta" },
  COMPLETED: { label: "Concluída", tone: "ok", dot: "bg-ok" },
  CANCELLED: { label: "Cancelada", tone: "neutro", dot: "bg-linha-forte" },
  NO_SHOW: { label: "Faltou", tone: "erro", dot: "bg-erro" },
};

/** Transições permitidas a partir de cada situação. */
export const NEXT_STATUS: Record<ApptStatus, ApptStatus[]> = {
  SCHEDULED: ["CONFIRMED", "WAITING", "IN_PROGRESS", "NO_SHOW", "CANCELLED"],
  CONFIRMED: ["WAITING", "IN_PROGRESS", "NO_SHOW", "CANCELLED", "SCHEDULED"],
  WAITING: ["IN_PROGRESS", "CONFIRMED", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "WAITING", "CONFIRMED"],
  COMPLETED: ["IN_PROGRESS"],
  CANCELLED: ["SCHEDULED"],
  NO_SHOW: ["SCHEDULED"],
};

export const ACTION_LABEL: Record<ApptStatus, string> = {
  SCHEDULED: "Voltar para agendada",
  CONFIRMED: "Confirmar presença",
  WAITING: "Chegou",
  IN_PROGRESS: "Iniciar atendimento",
  COMPLETED: "Concluir",
  CANCELLED: "Cancelar consulta",
  NO_SHOW: "Marcar falta",
};

/** Quando a mudança desfaz um passo, o botão diz isso. */
export function actionLabel(from: ApptStatus, to: ApptStatus) {
  if (from === "WAITING" && to === "CONFIRMED") return "Desfazer chegada";
  if (from === "IN_PROGRESS" && to === "WAITING") return "Voltar para aguardando";
  if (from === "IN_PROGRESS" && to === "CONFIRMED") return "Voltar para confirmada";
  if (from === "COMPLETED") return "Reabrir atendimento";
  return ACTION_LABEL[to];
}

/** Situações em que ainda faz sentido mudar dia ou horário. */
export const isMovable = (s: ApptStatus) => s === "SCHEDULED" || s === "CONFIRMED" || s === "WAITING";

/** "2026-12-14" + "08:30" → Date (instante em Brasília) */
export function localToDate(day: string, time: string) {
  return new Date(`${day}T${time}:00.000${TZ_OFFSET}`);
}

/** Date → { day: "2026-12-14", time: "08:30", minutes: 510, weekday: 0..6 (0 = domingo) } em Brasília */
export function dateToLocal(d: Date) {
  const l = new Date(d.getTime() - OFFSET_MS);
  const day = l.toISOString().slice(0, 10);
  const time = l.toISOString().slice(11, 16);
  return { day, time, minutes: l.getUTCHours() * 60 + l.getUTCMinutes(), weekday: l.getUTCDay() };
}

export function todayLocal() {
  return dateToLocal(new Date()).day;
}

export function isDay(v: unknown): v is string {
  return typeof v === "string" && parseDateOnly(v) !== null;
}

export function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Segunda-feira da semana do dia. */
export function weekStart(day: string) {
  const wd = new Date(`${day}T12:00:00Z`).getUTCDay(); // 0 = domingo
  return addDays(day, wd === 0 ? -6 : 1 - wd);
}

export function monthGrid(day: string) {
  const first = `${day.slice(0, 7)}-01`;
  const start = weekStart(first);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

export function toMinutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function fmtMinutes(m: number) {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function dayLabel(day: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) {
  return new Intl.DateTimeFormat("pt-BR", { ...opts, timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
}

/** Preenche mensagens prontas ({{paciente.primeiroNome}}, {{consulta.data}}...). */
export function fillMessage(body: string, map: Record<string, string>) {
  return body.replace(/\{\{\s*([a-zA-Z.]+)\s*\}\}/g, (m, k: string) => map[k] ?? m);
}

/** Distribui itens que se sobrepõem em colunas lado a lado (encaixes). */
export function layoutLanes<T extends { start: number; end: number }>(items: T[]) {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: (T & { lane: number; lanes: number })[] = [];
  let cluster: (T & { lane: number; lanes: number })[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const lanes = Math.max(1, ...cluster.map((c) => c.lane + 1));
    for (const c of cluster) c.lanes = lanes;
    out.push(...cluster);
    cluster = [];
  };
  for (const it of sorted) {
    if (it.start >= clusterEnd && cluster.length) flush();
    const used = new Set(cluster.filter((c) => c.end > it.start).map((c) => c.lane));
    let lane = 0;
    while (used.has(lane)) lane++;
    cluster.push({ ...it, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, it.end);
  }
  if (cluster.length) flush();
  return out;
}

/** Início mais próximo em passos de 15 min, sem sair da janela mostrada. */
export function snapStart(minute: number, duration: number, minM: number, maxM: number, step = 15) {
  const s = Math.round(minute / step) * step;
  return Math.max(minM, Math.min(s, Math.floor((maxM - duration) / step) * step));
}
