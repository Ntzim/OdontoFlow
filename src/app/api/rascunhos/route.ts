import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/server/auth";
import { can } from "@/lib/permissions";
import { sameOrigin } from "@/lib/request";
import { SPECS, sanitizeFormData } from "@/lib/clinical-forms";
import { parseDraftKey, sanitizeEvolutionDraft } from "@/lib/drafts";
import type { Prisma } from "@/generated/prisma/client";

const MAX = 200_000;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

async function read(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return { error: fail("Não autenticado", 401) };
  if (!sameOrigin(request)) return { error: fail("Origem não permitida", 403) };
  if (!can(user.role, "clinical.write")) return { error: fail("Sem permissão", 403) };
  const text = await request.text();
  if (text.length > MAX) return { error: fail("Rascunho grande demais", 413) };
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text);
  } catch {
    return { error: fail("Pedido inválido", 400) };
  }
  const key = parseDraftKey(body?.key);
  if (!key || typeof body.patientId !== "string") return { error: fail("Pedido inválido", 400) };
  return { user, key, rawKey: body.key as string, patientId: body.patientId, body };
}

// Guarda o que está sendo digitado. Cada usuário só enxerga o próprio rascunho.
export async function PUT(request: NextRequest) {
  const r = await read(request);
  if ("error" in r) return r.error;
  const { user, key, rawKey, patientId, body } = r;
  const patient = await db.patient.findFirst({ where: { id: patientId, clinicId: user.clinicId }, select: { id: true } });
  if (!patient) return fail("Paciente não encontrado", 404);
  const data = (key.type === "form" ? sanitizeFormData(SPECS[key.form], body.data) : sanitizeEvolutionDraft(body.data)) as Prisma.InputJsonValue;
  const base = typeof body.base === "string" ? body.base.slice(0, 80) : "";
  const saved = await db.formDraft.upsert({
    where: { userId_patientId_key: { userId: user.id, patientId, key: rawKey } },
    create: { clinicId: user.clinicId, userId: user.id, patientId, key: rawKey, base, data },
    update: { base, data },
  });
  return NextResponse.json({ at: saved.updatedAt.toISOString() });
}

export async function DELETE(request: NextRequest) {
  const r = await read(request);
  if ("error" in r) return r.error;
  await db.formDraft.deleteMany({ where: { userId: r.user.id, clinicId: r.user.clinicId, patientId: r.patientId, key: r.rawKey } });
  return NextResponse.json({ ok: true });
}
