import "server-only";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/server/auth";
import type { Prisma } from "@/generated/prisma/client";

type Tx = Prisma.TransactionClient | typeof db;

function toJson(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

/** Registra uma ação no histórico de auditoria. Aceita a transação em curso. */
export async function audit(
  user: CurrentUser,
  action: string,
  entity: string,
  entityId: string | null,
  change?: { before?: unknown; after?: unknown },
  tx: Tx = db,
) {
  let ip: string | null = null;
  try {
    const h = await headers();
    ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || null;
  } catch {
    // fora de uma requisição (scripts): sem IP
  }
  await tx.auditLog.create({
    data: {
      clinicId: user.clinicId,
      userId: user.id,
      action,
      entity,
      entityId,
      before: toJson(change?.before),
      after: toJson(change?.after),
      ip,
    },
  });
}
