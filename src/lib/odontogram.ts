// Odontograma em notação FDI.
// Permanentes: quadrantes 1–4 (11–18, 21–28, 31–38, 41–48). Decíduos: 5–8 (51–55 … 81–85).

export const PERMANENT_UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
export const PERMANENT_LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
export const DECIDUOUS_UPPER = [55, 54, 53, 52, 51, 61, 62, 63, 64, 65];
export const DECIDUOUS_LOWER = [85, 84, 83, 82, 81, 71, 72, 73, 74, 75];

const ALL = new Set([...PERMANENT_UPPER, ...PERMANENT_LOWER, ...DECIDUOUS_UPPER, ...DECIDUOUS_LOWER]);
export const isValidTooth = (n: number) => ALL.has(n);

export const SURFACES = [
  { key: "O", label: "Oclusal / incisal" },
  { key: "M", label: "Mesial" },
  { key: "D", label: "Distal" },
  { key: "V", label: "Vestibular" },
  { key: "L", label: "Lingual / palatina" },
] as const;

export const TOOTH_CONDITIONS = [
  { key: "HEALTHY", label: "Hígido", surfaces: false },
  { key: "CARIES", label: "Cárie", surfaces: true },
  { key: "RESTORATION", label: "Restauração", surfaces: true },
  { key: "SEALANT", label: "Selante", surfaces: true },
  { key: "FRACTURE", label: "Fratura", surfaces: true },
  { key: "ENDODONTIC", label: "Tratamento endodôntico", surfaces: false },
  { key: "CROWN", label: "Coroa", surfaces: false },
  { key: "IMPLANT", label: "Implante", surfaces: false },
  { key: "PROSTHESIS", label: "Prótese", surfaces: false },
  { key: "MOBILITY", label: "Mobilidade", surfaces: false },
  { key: "EXTRACTION_INDICATED", label: "Extração indicada", surfaces: false },
  { key: "EXTRACTED", label: "Extraído", surfaces: false },
  { key: "MISSING", label: "Ausente", surfaces: false },
  { key: "OTHER", label: "Outra condição", surfaces: false },
] as const;

export type ConditionKey = (typeof TOOTH_CONDITIONS)[number]["key"];

export const CONDITION_LABEL = Object.fromEntries(TOOTH_CONDITIONS.map((c) => [c.key, c.label])) as Record<ConditionKey, string>;

export const STATUS_OPTIONS = [
  { key: "EXISTING", label: "Encontrado na avaliação", hint: "o que já existia" },
  { key: "PLANNED", label: "A realizar", hint: "entra no plano de tratamento" },
  { key: "DONE", label: "Realizado", hint: "feito no consultório" },
] as const;

export const STATUS_LABEL: Record<string, string> = { EXISTING: "Encontrado", PLANNED: "A realizar", DONE: "Realizado" };

export function toothName(n: number) {
  const q = Math.floor(n / 10);
  const pos = n % 10;
  const deciduous = q >= 5;
  const arch = q === 1 || q === 2 || q === 5 || q === 6 ? "superior" : "inferior";
  const side = q === 1 || q === 4 || q === 5 || q === 8 ? "direito" : "esquerdo";
  const PERM = ["", "incisivo central", "incisivo lateral", "canino", "1º pré-molar", "2º pré-molar", "1º molar", "2º molar", "3º molar"];
  const DEC = ["", "incisivo central", "incisivo lateral", "canino", "1º molar", "2º molar"];
  return `${(deciduous ? DEC : PERM)[pos]} ${arch} ${side}${deciduous ? " (decíduo)" : ""}`;
}

export type ToothState = { condition: ConditionKey; status: string; surfaces: string[]; notes: string | null; at: string };

/**
 * Estado atual de cada dente a partir do histórico (somente acréscimo).
 * Condições de superfície se acumulam por face; condições do dente inteiro substituem o estado.
 */
export function currentState(records: { tooth: number; condition: string; status: string; surfaces: string[]; notes: string | null; createdAt: Date | string }[]) {
  const sorted = [...records].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  const map = new Map<number, { whole?: ToothState; faces: Record<string, ToothState> }>();
  for (const r of sorted) {
    const entry = map.get(r.tooth) ?? { faces: {} };
    const st: ToothState = { condition: r.condition as ConditionKey, status: r.status, surfaces: r.surfaces, notes: r.notes, at: new Date(r.createdAt).toISOString() };
    const def = TOOTH_CONDITIONS.find((c) => c.key === r.condition);
    if (def?.surfaces && r.surfaces.length) {
      for (const s of r.surfaces) entry.faces[s] = st;
    } else {
      entry.whole = st;
      // Hígido, extraído ou ausente "zeram" as faces registradas antes
      if (["HEALTHY", "EXTRACTED", "MISSING"].includes(r.condition)) entry.faces = {};
    }
    map.set(r.tooth, entry);
  }
  return map;
}
