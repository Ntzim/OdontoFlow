import "server-only";
import { db } from "@/lib/db";
import { CONDITION_LABEL, currentState, type ToothState } from "@/lib/odontogram";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/**
 * Dentes que a profissional marcou como "a realizar" no odontograma, prontos para entrar numa opção.
 * O preço só é preenchido quando há no catálogo um procedimento com o mesmo nome da condição;
 * o sistema não escolhe conduta: só traz o que já foi planejado.
 */
export async function plannedTeeth(clinicId: string, patientId: string, procedures: { id: string; name: string; price: number }[]) {
  const records = await db.toothRecord.findMany({ where: { clinicId, patientId }, select: { tooth: true, condition: true, status: true, surfaces: true, notes: true, createdAt: true } });
  const out: { tooth: number; description: string; procedureId: string | null; price: number }[] = [];
  const push = (tooth: number, st: ToothState, faces: string[]) => {
    const label = CONDITION_LABEL[st.condition] ?? st.condition;
    const proc = procedures.find((p) => norm(p.name) === norm(label)) ?? procedures.find((p) => norm(p.name).startsWith(norm(label)));
    out.push({ tooth, description: `${proc?.name ?? label}${faces.length ? ` (${faces.join("")})` : ""}`, procedureId: proc?.id ?? null, price: proc?.price ?? 0 });
  };
  for (const [tooth, entry] of [...currentState(records)].sort((a, b) => a[0] - b[0])) {
    if (entry.whole?.status === "PLANNED") push(tooth, entry.whole, []);
    // faces com a mesma condição planejada viram uma linha só
    const groups = new Map<string, { st: ToothState; faces: string[] }>();
    for (const [face, st] of Object.entries(entry.faces)) {
      if (st.status !== "PLANNED") continue;
      const g = groups.get(st.condition) ?? { st, faces: [] };
      g.faces.push(face);
      groups.set(st.condition, g);
    }
    for (const g of groups.values()) push(tooth, g.st, g.faces);
  }
  return out;
}
