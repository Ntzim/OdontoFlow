"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/server/auth";
import { audit } from "@/server/audit";
import { createInvite, isPlatformAdmin } from "@/server/platform";
import { formValues, type ActionState } from "@/lib/action";

async function requireAdmin() {
  const user = await requireUser();
  if (!isPlatformAdmin(user)) redirect("/sem-permissao");
  return user;
}

async function baseUrl() {
  const h = await headers();
  const first = (v: string | null) => v?.split(",")[0].trim() || null;
  const host = first(h.get("x-forwarded-host")) ?? h.get("host");
  // Atrás do proxy (Railway, Caddy) vale o que ele informa; sem proxy, só localhost dispensa HTTPS
  const forwarded = first(h.get("x-forwarded-proto"));
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host ?? "");
  const proto = forwarded === "https" || forwarded === "http" ? forwarded : local ? "http" : "https";
  return process.env.APP_URL?.replace(/\/$/, "") || `${proto}://${host}`;
}

export type InviteState = ActionState & { link?: string };

export async function createInviteAction(_: InviteState, form: FormData): Promise<InviteState> {
  const user = await requireAdmin();
  const note = String(form.get("note") ?? "").trim().slice(0, 120) || null;
  if (!note) return { fieldErrors: { note: "Diga para quem é o convite, para reconhecer depois." }, values: formValues(form) };
  const { invite, code } = await createInvite(user, note);
  await audit(user, "invite.create", "ClinicInvite", invite.id, { after: { note, expiresAt: invite.expiresAt } });
  revalidatePath("/configuracoes/convites");
  return { ok: true, message: "Convite criado.", link: `${await baseUrl()}/cadastro?convite=${code}` };
}

export async function revokeInviteAction(form: FormData) {
  const user = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const { count } = await db.clinicInvite.updateMany({ where: { id, usedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
  if (count) await audit(user, "invite.revoke", "ClinicInvite", id);
  revalidatePath("/configuracoes/convites");
}
