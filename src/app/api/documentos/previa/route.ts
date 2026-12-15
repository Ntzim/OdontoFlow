import { NextResponse, type NextRequest } from "next/server";
import { sameOrigin } from "@/lib/request";
import { getCurrentUser } from "@/server/auth";
import { can } from "@/lib/permissions";
import { prepareDocument } from "@/server/document-issue";
import { PREVIEW_ID } from "@/server/documents";

// Pré-visualização: gera o PDF a partir do formulário e devolve sem gravar nada.
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origem inválida" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (!can(user.role, "documents.issue")) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });

  const form = await request.formData();
  const prepared = await prepareDocument(user, form, PREVIEW_ID);
  if (!prepared.ok) {
    const items = Object.values(prepared.fieldErrors);
    const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Pré-visualização</title><body style="font-family:system-ui;padding:32px;color:#1f2328"><h1 style="font-size:18px">Não foi possível gerar a pré-visualização</h1><p>${escape(prepared.error)}</p><ul>${items.map((i) => `<li>${escape(i)}</li>`).join("")}</ul><p>Feche esta aba, ajuste o formulário e tente de novo.</p></body></html>`;
    return new NextResponse(html, { status: 422, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  }
  return new NextResponse(new Uint8Array(prepared.buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="previa.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}

function escape(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
