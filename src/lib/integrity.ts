import { createHash } from "node:crypto";

const EVOLUTION_KEYS = ["patientId", "performedAt", "procedure", "teeth", "materials", "anesthetics", "description", "complications", "instructions", "notes", "amendsId", "professionalId"] as const;

/** Hash SHA-256 do conteúdo clínico de uma evolução, calculado ao finalizar. Permite provar que o texto não mudou. */
export function evolutionHash(e: Record<string, unknown>) {
  const payload = EVOLUTION_KEYS.map((k) => {
    const v = e[k];
    return `${k}=${v instanceof Date ? v.toISOString() : (v ?? "")}`;
  }).join("\n");
  return createHash("sha256").update(payload).digest("hex");
}
