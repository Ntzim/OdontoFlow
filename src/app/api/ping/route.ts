/** Resposta mínima para a tela saber se o servidor está ao alcance. Não lê nem informa nada. */
export const dynamic = "force-dynamic";
export function GET() {
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
