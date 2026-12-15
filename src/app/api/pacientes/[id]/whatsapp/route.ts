import { NextResponse, type NextRequest } from "next/server";
import { publicUrl } from "@/lib/request";
import { getCurrentUser } from "@/server/auth";
import { can } from "@/lib/permissions";
import { prepareWhatsApp } from "@/server/messages";

/** Abre o WhatsApp com uma mensagem de relacionamento pronta (retorno, acompanhamento, agradecimento). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return NextResponse.json({ error: "Origem inválida" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(publicUrl(request, "/login"));
  if (!can(user.role, "patients.write")) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  const { id } = await params;
  const r = await prepareWhatsApp(user, { patientId: id, templateKey: request.nextUrl.searchParams.get("modelo") ?? "return" });
  if ("url" in r) return NextResponse.redirect(r.url);
  return NextResponse.redirect(publicUrl(request, r.error === "paciente" ? "/pacientes" : `/pacientes/${id}/comunicacao?erro=${r.error}`));
}
