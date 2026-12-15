import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { onlyDigits } from "@/lib/format";

type Address = { street: string; district: string; city: string; state: string };
// CEP muda pouco: guarda os últimos consultados enquanto o sistema estiver no ar
const cache = new Map<string, Address>();

// Consulta feita pelo servidor: o ViaCEP recebe só o número do CEP, nunca o paciente nem o endereço de quem usa.
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const cep = onlyDigits(request.nextUrl.searchParams.get("cep") ?? "");
  if (cep.length !== 8) return NextResponse.json({ error: "CEP inválido." }, { status: 400 });
  const known = cache.get(cep);
  if (known) return NextResponse.json(known);
  try {
    const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(String(res.status));
    const j = (await res.json()) as Record<string, unknown>;
    if (j.erro) return NextResponse.json({ error: "CEP não encontrado. Confira o número ou preencha à mão." }, { status: 404 });
    const s = (v: unknown) => (typeof v === "string" ? v.slice(0, 160) : "");
    const address = { street: s(j.logradouro), district: s(j.bairro), city: s(j.localidade), state: s(j.uf) };
    if (cache.size > 500) cache.clear();
    cache.set(cep, address);
    return NextResponse.json(address);
  } catch {
    return NextResponse.json({ error: "Não deu para consultar o CEP agora. Preencha à mão." }, { status: 502 });
  }
}
