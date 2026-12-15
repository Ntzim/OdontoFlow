/**
 * Quem está ligado ao "voltar" do navegador. O ouvinte é registrado em instrumentation-client.ts,
 * antes do roteador do Next: em `window` os ouvintes de popstate rodam na ordem de registro, e
 * quem chega depois do roteador já encontra a página trocada.
 */
export const backGuard: { handler: ((e: PopStateEvent) => void) | null } = { handler: null };
