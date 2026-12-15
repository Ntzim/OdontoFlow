import "server-only";
import { db } from "@/lib/db";
import type { StoredDraft } from "@/lib/drafts";

/** Rascunhos automáticos deste usuário para o paciente. Ninguém vê o rascunho de outra pessoa. */
export function formDrafts(userId: string, patientId: string) {
  return db.formDraft.findMany({ where: { userId, patientId }, orderBy: { updatedAt: "desc" } });
}

export function storedDraft(list: Awaited<ReturnType<typeof formDrafts>>, key: string): StoredDraft | null {
  const d = list.find((x) => x.key === key);
  return d ? { data: d.data as Record<string, unknown>, base: d.base, at: d.updatedAt.toISOString() } : null;
}
