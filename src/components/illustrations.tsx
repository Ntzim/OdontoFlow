// Ilustrações dos estados vazios (pacote visual do OdontoFlow, redesenhadas nas cores do sistema).
// Usadas só quando o consultório ainda não tem nada na área; filtro sem resultado continua com ícone.
// As cores vêm das classes .ilu-* em globals.css, que leem os tokens: seguem o tema claro e o escuro.

const BOX = "h-auto w-[180px] sm:w-[220px]";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 320 150" className={BOX} aria-hidden focusable="false">
      {children}
    </svg>
  );
}

function Appointments() {
  return (
    <Frame>
      <rect x="1" y="1" width="318" height="148" rx="18" className="ilu-fundo" />
      <rect x="22" y="22" width="124" height="106" rx="12" className="ilu-superficie" />
      <path d="M22 48h124" className="ilu-linha" />
      <path d="M43 16v16M125 16v16" className="ilu-traco" strokeWidth="4" strokeLinecap="round" />
      <g className="ilu-claro">
        <rect x="38" y="62" width="20" height="17" rx="4" />
        <rect x="69" y="62" width="20" height="17" rx="4" />
        <rect x="100" y="62" width="20" height="17" rx="4" />
        <rect x="38" y="91" width="20" height="17" rx="4" />
        <rect x="69" y="91" width="20" height="17" rx="4" />
      </g>
      <rect x="100" y="91" width="20" height="17" rx="4" className="ilu-forte" />
      <circle cx="218" cy="74" r="39" className="ilu-superficie" />
      <path d="M199 75h38M218 56v38" className="ilu-traco" strokeWidth="7" strokeLinecap="round" />
      <circle cx="274" cy="35" r="13" className="ilu-medio" />
      <path d="m268 35 4 4 8-9" className="ilu-traco-medio" strokeWidth="2" fill="none" strokeLinecap="round" />
    </Frame>
  );
}

function Patients() {
  return (
    <Frame>
      <rect width="320" height="150" rx="18" className="ilu-fundo" />
      <circle cx="160" cy="74" r="48" className="ilu-superficie" />
      <circle cx="160" cy="58" r="17" className="ilu-medio" />
      <path d="M126 111c4-22 17-33 34-33s30 11 34 33" className="ilu-claro" />
      <circle cx="91" cy="48" r="22" className="ilu-claro" />
      <circle cx="91" cy="42" r="8" className="ilu-medio" />
      <path d="M75 68c2-12 8-18 16-18s14 6 16 18" className="ilu-medio" />
      <circle cx="230" cy="48" r="22" className="ilu-claro" />
      <circle cx="230" cy="42" r="8" className="ilu-medio" />
      <path d="M214 68c2-12 8-18 16-18s14 6 16 18" className="ilu-medio" />
      <rect x="118" y="119" width="84" height="8" rx="4" className="ilu-claro" />
    </Frame>
  );
}

function Treatment() {
  return (
    <Frame>
      <rect width="320" height="150" rx="18" className="ilu-fundo" />
      <path d="M160 22c17-8 26 3 40 0 17-4 30 10 27 29-3 18-14 29-18 49-4 19-15 27-25 15-7-8-8-27-17-27s-10 19-17 27c-10 12-21 4-25-15-4-20-15-31-18-49-3-19 10-33 27-29 14 3 23-8 40 0Z" className="ilu-superficie ilu-traco-medio" strokeWidth="3" />
      <path d="M160 22v95" className="ilu-linha" strokeWidth="2" strokeDasharray="4 5" />
      <circle cx="160" cy="75" r="8" className="ilu-forte" />
      <path d="M160 75h43" className="ilu-traco" strokeWidth="3" strokeLinecap="round" />
      <circle cx="215" cy="75" r="13" className="ilu-claro" />
    </Frame>
  );
}

function Stock() {
  return (
    <Frame>
      <rect width="320" height="150" rx="18" className="ilu-fundo" />
      <g transform="translate(54 30)">
        <path d="m70 0 62 34-62 34L8 34 70 0Z" className="ilu-claro" />
        <path d="m8 34 62 34v50L8 84V34Z" className="ilu-medio" />
        <path d="m132 34-62 34v50l62-34V34Z" className="ilu-forte" />
        <path d="m39 17 62 34M70 68v50" className="ilu-traco-superficie" strokeWidth="3" opacity=".8" />
      </g>
      <circle cx="247" cy="42" r="17" className="ilu-superficie" />
      <path d="M247 32v20M237 42h20" className="ilu-traco" strokeWidth="3" strokeLinecap="round" />
    </Frame>
  );
}

/** Sem a linha de tendência do desenho original: tela vazia não pode sugerir resultado. */
function Finance() {
  return (
    <Frame>
      <rect width="320" height="150" rx="18" className="ilu-fundo" />
      <rect x="28" y="25" width="264" height="100" rx="13" className="ilu-superficie" />
      <path d="M48 101V86M82 101V86M116 101V86M150 101V86M184 101V86M218 101V86M252 101V86" className="ilu-traco-claro" strokeWidth="12" strokeLinecap="round" />
      <path d="M45 52h70M45 66h44" className="ilu-linha" strokeWidth="6" strokeLinecap="round" />
      <circle cx="252" cy="52" r="13" className="ilu-claro" />
      <path d="M252 45v14M247 52h10" className="ilu-traco" strokeWidth="2.5" strokeLinecap="round" />
    </Frame>
  );
}

export const ILLUSTRATIONS = { appointments: Appointments, patients: Patients, treatment: Treatment, stock: Stock, finance: Finance } as const;
export type IllustrationName = keyof typeof ILLUSTRATIONS;

export function Illustration({ name }: { name: IllustrationName }) {
  const Art = ILLUSTRATIONS[name];
  return <Art />;
}
