// Endereço público da requisição. Atrás de um proxy (Nginx, Caddy), request.url traz o endereço interno.
type Req = { headers: Headers; nextUrl: { host: string; protocol: string } };
const first = (v: string | null) => v?.split(",")[0].trim() || null;

export function publicHost(r: Req) {
  return first(r.headers.get("x-forwarded-host")) ?? r.headers.get("host") ?? r.nextUrl.host;
}

export function publicUrl(r: Req, path: string) {
  const proto = first(r.headers.get("x-forwarded-proto")) ?? r.nextUrl.protocol.replace(":", "");
  return new URL(path, `${proto === "https" ? "https" : "http"}://${publicHost(r)}`);
}

/** Envios (POST) só da própria origem. */
export function sameOrigin(r: Req) {
  const origin = r.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === publicHost(r);
  } catch {
    return false;
  }
}

/** Destino interno depois do login. Recusa "//site", "/\site" e afins, que o navegador leva para fora. */
export function safeNext(next: string) {
  if (!next.startsWith("/")) return "/";
  try {
    const u = new URL(next, "http://interno.local");
    return u.host === "interno.local" ? u.pathname + u.search + u.hash : "/";
  } catch {
    return "/";
  }
}
