import { NextResponse, type NextRequest } from "next/server";
import { publicUrl } from "@/lib/request";

// Checagem rápida: sem cookie de sessão, vai para o login.
// A validação de verdade (sessão no banco, permissões) acontece no servidor, em requireUser().
const PUBLIC = ["/login", "/primeiro-acesso", "/cadastro", "/termos", "/privacidade", "/api/ping"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();
  if (!request.cookies.has("of_session")) {
    // Envio de formulário segue: requireUser() recusa e a tela explica, sem perder o que foi digitado
    if (request.method === "POST" && request.headers.has("next-action")) return NextResponse.next();
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    const url = publicUrl(request, "/login");
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|woff2?)$).*)"],
};
