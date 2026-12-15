// Rascunho automático dos formulários clínicos. Vive no servidor, por usuário, e nunca vale como registro.

export const EVOLUTION_FIELDS = ["performedAt", "procedure", "teeth", "materials", "anesthetics", "description", "complications", "instructions", "notes"] as const;

export type StoredDraft = { data: Record<string, unknown>; base: string; at: string };

/** ANAMNESIS, DENTAL_INQUIRY, CLINICAL_EXAM ou EVOLUTION:new[:consulta] / edit:<id> / amend:<id> */
export function parseDraftKey(key: unknown) {
  if (typeof key !== "string") return null;
  if (key === "ANAMNESIS" || key === "DENTAL_INQUIRY" || key === "CLINICAL_EXAM") return { type: "form" as const, form: key as "ANAMNESIS" | "DENTAL_INQUIRY" | "CLINICAL_EXAM" };
  const m = /^EVOLUTION:(new|edit|amend)(?::([a-z0-9]{1,40}))?$/.exec(key);
  if (!m || (m[1] !== "new" && !m[2])) return null;
  return { type: "evolution" as const, mode: m[1] as "new" | "edit" | "amend", ref: m[2] ?? null };
}

export const evolutionDraftKey = (mode: "new" | "edit" | "amend", ref?: string | null) => `EVOLUTION:${mode}${ref ? `:${ref}` : ""}`;

/** Endereço que reabre a evolução de onde parou. */
export function evolutionDraftHref(key: string) {
  const k = parseDraftKey(key);
  if (k?.type !== "evolution") return null;
  const q = k.mode === "edit" ? `editar=${k.ref}` : k.mode === "amend" ? `corrigir=${k.ref}` : `nova=1${k.ref ? `&consulta=${k.ref}` : ""}`;
  return `?${q}#nova-evolucao`;
}

/** Só os campos conhecidos da evolução, como texto e com limite. */
export function sanitizeEvolutionDraft(raw: unknown) {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return Object.fromEntries(EVOLUTION_FIELDS.map((f) => [f, typeof o[f] === "string" ? (o[f] as string).slice(0, 8000) : ""]));
}
