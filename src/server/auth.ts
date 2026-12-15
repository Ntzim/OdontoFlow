import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { db } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { can, type Permission } from "@/lib/permissions";
import { SESSION_OVER } from "@/lib/action";

export const SESSION_COOKIE = "of_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // duração máxima: 12 horas
const IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000; // sem uso por 2 horas: sai
const MAX_FAILED_LOGINS = 5;
const LOCK_MS = 15 * 60 * 1000;

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  clinicId: string;
  professionalId: string | null;
};

const ARGON_OPTS = { memoryCost: 19456, timeCost: 2, parallelism: 1 };

export function hashPassword(password: string) {
  return hash(password, ARGON_OPTS);
}

export function verifyPassword(passwordHash: string, password: string) {
  return verify(passwordHash, password);
}

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

async function requestMeta() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || null;
  return { ip, userAgent: h.get("user-agent")?.slice(0, 300) ?? null };
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const { ip, userAgent } = await requestMeta();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.session.create({ data: { id: sha256(token), userId, expiresAt, ip, userAgent } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: sha256(token) } });
  store.delete(SESSION_COOKIE);
}

/** Usuário da requisição atual, ou null. Validado no banco a cada requisição. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const id = sha256(token);
  const session = await db.session.findUnique({
    where: { id },
    include: { user: { include: { professional: { select: { id: true } } } } },
  });
  if (!session) return null;
  const now = Date.now();
  if (
    session.expiresAt.getTime() < now ||
    now - session.lastSeenAt.getTime() > IDLE_TIMEOUT_MS ||
    !session.user.active
  ) {
    await db.session.delete({ where: { id } }).catch(() => {});
    return null;
  }
  // Atualiza o "visto por último" no máximo uma vez por minuto
  if (now - session.lastSeenAt.getTime() > 60_000) {
    await db.session.update({ where: { id }, data: { lastSeenAt: new Date(now) } }).catch(() => {});
  }
  const u = session.user;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    clinicId: u.clinicId,
    professionalId: u.professional?.id ?? null,
  };
});

/** Exige sessão válida (e, opcionalmente, uma permissão). Use em páginas e em toda Server Action. */
export async function requireUser(permission?: Permission): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    // Envio de formulário: levar ao login jogaria fora o que foi digitado. A tela avisa e mantém tudo.
    if ((await headers()).has("next-action")) throw Object.assign(new Error("Sessão encerrada"), { digest: SESSION_OVER });
    redirect("/login");
  }
  if (permission && !can(user.role, permission)) redirect("/sem-permissao");
  return user;
}

/** Primeiro acesso: com SETUP_CODE definido, só cria a conta quem tem o código. Sem isso, num endereço público, a primeira visita viraria dona do sistema. */
export function setupAllowed(code: unknown) {
  const expected = process.env.SETUP_CODE;
  return !expected || (typeof code === "string" && sha256(code) === sha256(expected));
}

export type LoginResult = { ok: true } | { ok: false; error: string };

export async function attemptLogin(email: string, password: string): Promise<LoginResult> {
  const generic = { ok: false as const, error: "E-mail ou senha incorretos." };
  const user = await db.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  const { ip } = await requestMeta();
  if (!user || !user.active) {
    // Mesmo custo de tempo para não revelar se o e-mail existe
    await hashPassword(password);
    return generic;
  }
  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    return { ok: false, error: "Muitas tentativas. Tente de novo em alguns minutos." };
  }
  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    // Soma no banco: tentativas simultâneas também contam
    const { failedLogins } = await db.user.update({ where: { id: user.id }, data: { failedLogins: { increment: 1 } }, select: { failedLogins: true } });
    if (failedLogins >= MAX_FAILED_LOGINS) await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MS) } });
    await db.auditLog.create({
      data: { clinicId: user.clinicId, userId: user.id, action: "auth.login_failed", entity: "User", entityId: user.id, ip },
    });
    return generic;
  }
  await db.user.update({
    where: { id: user.id },
    data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  await createSession(user.id);
  await db.auditLog.create({
    data: { clinicId: user.clinicId, userId: user.id, action: "auth.login", entity: "User", entityId: user.id, ip },
  });
  return { ok: true };
}
