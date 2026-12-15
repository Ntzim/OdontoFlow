export const WEEKDAYS = [
  { key: "mon", label: "segunda", short: "Seg" },
  { key: "tue", label: "terça", short: "Ter" },
  { key: "wed", label: "quarta", short: "Qua" },
  { key: "thu", label: "quinta", short: "Qui" },
  { key: "fri", label: "sexta", short: "Sex" },
  { key: "sat", label: "sábado", short: "Sáb" },
  { key: "sun", label: "domingo", short: "Dom" },
] as const;

export type DayHours = { active: boolean; start: string; end: string; breakStart?: string; breakEnd?: string };
export type WorkingHours = Partial<Record<(typeof WEEKDAYS)[number]["key"], DayHours>>;

export const DEFAULT_HOURS: Record<string, DayHours> = {
  mon: { active: true, start: "08:00", end: "18:00", breakStart: "12:00", breakEnd: "13:00" },
  tue: { active: true, start: "08:00", end: "18:00", breakStart: "12:00", breakEnd: "13:00" },
  wed: { active: true, start: "08:00", end: "18:00", breakStart: "12:00", breakEnd: "13:00" },
  thu: { active: true, start: "08:00", end: "18:00", breakStart: "12:00", breakEnd: "13:00" },
  fri: { active: true, start: "08:00", end: "18:00", breakStart: "12:00", breakEnd: "13:00" },
  sat: { active: false, start: "08:00", end: "12:00" },
  sun: { active: false, start: "08:00", end: "12:00" },
};

export function hoursFor(saved: unknown): Record<string, DayHours> {
  const s = (saved ?? {}) as Record<string, DayHours>;
  const out: Record<string, DayHours> = {};
  for (const w of WEEKDAYS) out[w.key] = s[w.key] ?? DEFAULT_HOURS[w.key];
  return out;
}
