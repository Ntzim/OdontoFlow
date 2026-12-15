import { NextResponse, type NextRequest } from "next/server";
import { publicUrl } from "@/lib/request";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/server/auth";
import { can } from "@/lib/permissions";
import { prepareWhatsApp } from "@/server/messages";

/** Abre o WhatsApp com a mensagem da consulta pronta. Nada é enviado automaticamente. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Só a partir das telas do próprio sistema (evita registros forjados por links externos)
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return NextResponse.json({ error: "Origem inválida" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(publicUrl(request, "/login"));
  if (!can(user.role, "schedule.write")) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  const { id } = await params;
  const a = await db.appointment.findFirst({ where: { id, clinicId: user.clinicId }, select: { patientId: true } });
  if (!a) return NextResponse.json({ error: "Consulta não encontrada" }, { status: 404 });
  const r = await prepareWhatsApp(user, { patientId: a.patientId, appointmentId: id, templateKey: request.nextUrl.searchParams.get("modelo") ?? "confirmation" });
  return "url" in r ? NextResponse.redirect(r.url) : NextResponse.redirect(publicUrl(request, `/agenda/${id}?semwhats=${r.error}`));
}
