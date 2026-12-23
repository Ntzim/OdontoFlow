import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/server/auth";
import { INVITE_DAYS } from "@/lib/terms";

// Quem administra o serviço (não um consultório): pode convidar consultórios novos.
// Defina PLATFORM_ADMINS com os e-mails separados por vírgula. Vazio: ninguém convida.
export function isPlatformAdmin(user: Pick<CurrentUser, "email" | "role">) {
  const list = (process.env.PLATFORM_ADMINS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return user.role === "OWNER" && list.includes(user.email.toLowerCase());
}


const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

/** Gera um convite. O código volta uma única vez; no banco fica só o resumo dele. */
export async function createInvite(user: CurrentUser, note: string | null, days = INVITE_DAYS) {
  const code = randomBytes(24).toString("base64url");
  const invite = await db.clinicInvite.create({
    data: { tokenHash: sha256(code), note, createdById: user.id, expiresAt: new Date(Date.now() + days * 86_400_000) },
  });
  return { invite, code };
}

export type InviteProblem = "invalido" | "usado" | "vencido" | "cancelado";

export const INVITE_PROBLEM: Record<InviteProblem, string> = {
  invalido: "Este convite não existe. Confira se o endereço foi copiado inteiro.",
  usado: "Este convite já foi usado para abrir um consultório. Se a conta é sua, entre com o seu e-mail e senha.",
  vencido: "Este convite venceu. Peça um novo a quem enviou.",
  cancelado: "Este convite foi cancelado. Peça um novo a quem enviou.",
};

export async function findInvite(code: unknown) {
  if (typeof code !== "string" || code.length < 20 || code.length > 100) return { problem: "invalido" as const };
  const invite = await db.clinicInvite.findUnique({ where: { tokenHash: sha256(code) } });
  if (!invite) return { problem: "invalido" as const };
  if (invite.usedAt) return { problem: "usado" as const };
  if (invite.revokedAt) return { problem: "cancelado" as const };
  if (invite.expiresAt.getTime() < Date.now()) return { problem: "vencido" as const };
  return { invite };
}

export function inviteHash(code: string) {
  return sha256(code);
}
