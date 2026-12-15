// Marca do OdontoFlow (o logo da dentista é enviado em Configurações e vai nos documentos).
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <rect width="40" height="40" rx="12" fill="var(--acao)" />
      <path
        d="M13.2 11.5c2.4-1.3 4.4-.6 6.8.3 2.4-.9 4.4-1.6 6.8-.3 2.6 1.5 3.2 4.6 2.4 8-.6 2.6-1.4 4.4-1.9 7-.4 2.1-.9 3.9-2.3 3.9-1.6 0-1.8-2-2.3-4.3-.4-1.8-.9-3-2.7-3s-2.3 1.2-2.7 3c-.5 2.3-.7 4.3-2.3 4.3-1.4 0-1.9-1.8-2.3-3.9-.5-2.6-1.3-4.4-1.9-7-.8-3.4-.2-6.5 2.4-8Z"
        fill="none"
        stroke="var(--acao-texto)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="leading-tight">
        <span className="block text-legenda text-tinta-3">consultório</span>
        <span className="block text-titulo font-medium tracking-tight text-tinta-1">OdontoFlow</span>
      </span>
    </span>
  );
}
