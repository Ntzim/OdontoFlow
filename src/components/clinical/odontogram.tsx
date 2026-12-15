"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X, History } from "lucide-react";
import { recordTeethAction } from "@/server/actions/clinical";
import type { ActionState } from "@/lib/action";
import { unconfirmed, watched } from "@/components/safe-action";
import {
  PERMANENT_UPPER, PERMANENT_LOWER, DECIDUOUS_UPPER, DECIDUOUS_LOWER, SURFACES, TOOTH_CONDITIONS, STATUS_OPTIONS,
  CONDITION_LABEL, STATUS_LABEL, currentState, toothName, type ToothState, type ConditionKey,
} from "@/lib/odontogram";
import { Alert, Badge, Button, cx } from "@/components/ui";
import { formatDateTime } from "@/lib/format";

export type ToothRecordDTO = { id: string; tooth: number; condition: string; status: string; surfaces: string[]; notes: string | null; createdAt: string; author: string | null };

const FILL = { PLANNED: "var(--erro)", EXISTING: "var(--info)", DONE: "var(--info)" } as Record<string, string>;
const ABBR: Partial<Record<ConditionKey, string>> = { ENDODONTIC: "Endo", CROWN: "Coroa", IMPLANT: "Impl.", PROSTHESIS: "Prót.", MOBILITY: "Mob.", OTHER: "Obs.", HEALTHY: "Híg." };

/** Faces na tela: em cima/baixo dependem da arcada; esquerda/direita dependem do lado (mesial fica para o centro). */
function faceLayout(tooth: number) {
  const q = Math.floor(tooth / 10);
  const upper = [1, 2, 5, 6].includes(q);
  const rightSide = [1, 4, 5, 8].includes(q); // lado direito do paciente aparece à esquerda da tela
  return { top: upper ? "V" : "L", bottom: upper ? "L" : "V", left: rightSide ? "D" : "M", right: rightSide ? "M" : "D", center: "O" };
}

function Tooth({ n, state, selected, onClick }: { n: number; state?: { whole?: ToothState; faces: Record<string, ToothState> }; selected: boolean; onClick: () => void }) {
  const f = faceLayout(n);
  const whole = state?.whole;
  const gone = whole && ["EXTRACTED", "MISSING"].includes(whole.condition);
  const toExtract = whole?.condition === "EXTRACTION_INDICATED";
  const face = (key: string) => {
    const st = state?.faces[key];
    return { fill: st ? FILL[st.status] : "var(--superficie)", opacity: st ? 0.9 : 1 };
  };
  const wholeColor = whole ? FILL[whole.status] : undefined;
  const label = `Dente ${n}, ${toothName(n)}${whole ? `: ${CONDITION_LABEL[whole.condition]} (${STATUS_LABEL[whole.status]})` : ""}${Object.keys(state?.faces ?? {}).length ? ", com registros por face" : ""}`;
  const upperArch = [1, 2, 5, 6].includes(Math.floor(n / 10));
  const number = <span className={cx("num text-legenda", selected ? "font-semibold text-acao" : "text-tinta-2")}>{n}</span>;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      aria-label={label}
      title={label}
      className={cx("group flex w-full flex-col items-center gap-1 rounded-xl px-px py-1 transition sm:px-0.5", selected ? "bg-acao-suave ring-2 ring-acao" : "hover:bg-hover")}
    >
      {upperArch && number}
      <svg viewBox="0 0 40 40" className="aspect-square w-full max-w-10" aria-hidden>
        <g stroke="var(--borda-campo)" strokeWidth="1.2" strokeLinejoin="round" opacity={gone ? 0.35 : 1}>
          <polygon points="0,0 40,0 30,10 10,10" {...face(f.top)} />
          <polygon points="40,0 40,40 30,30 30,10" {...face(f.right)} />
          <polygon points="0,40 40,40 30,30 10,30" {...face(f.bottom)} />
          <polygon points="0,0 10,10 10,30 0,40" {...face(f.left)} />
          <rect x="10" y="10" width="20" height="20" {...face(f.center)} />
        </g>
        {(gone || toExtract) && (
          <g stroke={gone ? "var(--tinta-2)" : "var(--erro)"} strokeWidth="3" strokeLinecap="round">
            <line x1="4" y1="4" x2="36" y2="36" />
            <line x1="36" y1="4" x2="4" y2="36" />
          </g>
        )}
        {whole?.condition === "CROWN" && <circle cx="20" cy="20" r="18" fill="none" stroke={wholeColor} strokeWidth="2.5" />}
        {whole?.condition === "IMPLANT" && <path d="M14 12h12M15 17h10M16 22h8M17 27h6" stroke={wholeColor} strokeWidth="2.2" strokeLinecap="round" />}
        {whole?.condition === "ENDODONTIC" && <line x1="20" y1="3" x2="20" y2="37" stroke={wholeColor} strokeWidth="3" strokeLinecap="round" />}
      </svg>
      {!upperArch && number}
      <span className={cx("h-3 text-[10px] leading-3 whitespace-nowrap", whole && ABBR[whole.condition] ? "" : "invisible")} style={{ color: wholeColor }}>
        {whole ? ABBR[whole.condition] ?? "" : ""}
      </span>
    </button>
  );
}

export function Odontogram({ patientId, records, canWrite, defaultDentition }: { patientId: string; records: ToothRecordDTO[]; canWrite: boolean; defaultDentition: "permanent" | "deciduous" | "mixed" }) {
  const router = useRouter();
  const [dentition, setDentition] = useState(defaultDentition);
  const [selected, setSelected] = useState<number[]>([]);
  const [condition, setCondition] = useState<ConditionKey | null>(null);
  const [surfaces, setSurfaces] = useState<string[]>([]);
  const [status, setStatus] = useState("EXISTING");
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState<{ tone: "ok" | "erro"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const state = useMemo(() => currentState(records), [records]);
  const usesSurfaces = TOOTH_CONDITIONS.find((c) => c.key === condition)?.surfaces;

  const toggle = (n: number) => setSelected((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n]));
  const row = (teeth: number[]) => (
    <div className="mx-auto grid" style={{ gridTemplateColumns: `repeat(${teeth.length}, minmax(0, 1fr))`, maxWidth: teeth.length * 50 }}>
      {teeth.map((n, i) => (
        <div key={n} className={cx("min-w-0", i === teeth.length / 2 && "relative before:absolute before:inset-y-0 before:-left-px before:border-l before:border-dashed before:border-borda-campo")}>
          <Tooth n={n} state={state.get(n)} selected={selected.includes(n)} onClick={() => toggle(n)} />
        </div>
      ))}
    </div>
  );

  const submit = () => {
    if (!condition) return;
    setMsg(null);
    start(async () => {
      const res = await watched(recordTeethAction({ patientId, teeth: selected, surfaces: usesSurfaces ? surfaces : [], condition, status: status as "EXISTING", notes })).catch(async (e) => ({ error: await unconfirmed(e) }) as ActionState);
      if (res.ok) {
        setMsg({ tone: "ok", text: res.message ?? "Registrado." });
        setSelected([]);
        setSurfaces([]);
        setNotes("");
        router.refresh();
      } else setMsg({ tone: "erro", text: res.error ?? "Não foi possível registrar." });
    });
  };

  const history = selected.length === 1 ? records.filter((r) => r.tooth === selected[0]) : records;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-4">
        <div className="rounded-[var(--radius-painel)] border border-linha bg-superficie p-4 shadow-card sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-full border border-linha p-1" role="radiogroup" aria-label="Dentição">
              {([["permanent", "Permanente"], ["deciduous", "Decídua"], ["mixed", "Mista"]] as const).map(([k, l]) => (
                <button key={k} type="button" role="radio" aria-checked={dentition === k} onClick={() => setDentition(k)} className={cx("h-9 rounded-full px-3.5 text-apoio pointer-coarse:min-h-11", dentition === k ? "bg-acao text-acao-texto" : "text-tinta-2 hover:bg-hover")}>
                  {l}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-legenda text-tinta-3">
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm" style={{ background: "var(--info)" }} /> Existente / realizado</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm" style={{ background: "var(--erro)" }} /> A realizar</span>
            </div>
          </div>
          <div className="rolagem-fina overflow-x-auto pb-2">
            <div className="min-w-[560px] space-y-1">
              <p className="text-center text-legenda tracking-wide text-tinta-3 uppercase">Superior</p>
              {dentition !== "deciduous" && row(PERMANENT_UPPER)}
              {dentition !== "permanent" && row(DECIDUOUS_UPPER)}
              <div className="my-2 border-t border-linha" />
              {dentition !== "permanent" && row(DECIDUOUS_LOWER)}
              {dentition !== "deciduous" && row(PERMANENT_LOWER)}
              <p className="text-center text-legenda tracking-wide text-tinta-3 uppercase">Inferior</p>
            </div>
          </div>
          <p className="mt-3 text-center text-legenda text-tinta-3"><span className="block font-medium text-tinta-2 sm:hidden">Arraste para o lado para ver a arcada inteira.</span>Toque nos dentes para selecionar. O lado direito do paciente fica à esquerda da tela.</p>
        </div>

        <div className="rounded-[var(--radius-painel)] border border-linha bg-superficie p-5 shadow-card sm:p-6">
          <h2 className="mb-3 flex items-center gap-2 text-titulo text-tinta-1">
            <History size={16} aria-hidden /> Histórico {selected.length === 1 ? `do dente ${selected[0]}` : "de registros"}
          </h2>
          {history.length === 0 ? (
            <p className="text-corpo text-tinta-3">Nenhum registro {selected.length === 1 ? "para este dente" : "no odontograma ainda"}.</p>
          ) : (
            <ul className="divide-y divide-linha">
              {history.map((r) => (
                <li key={r.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2.5 text-corpo">
                  <span className="num w-10 shrink-0 font-medium text-tinta-1">{r.tooth}</span>
                  <span className="min-w-0 flex-1">
                    <span className="text-tinta-1">{CONDITION_LABEL[r.condition as ConditionKey]}</span>
                    {r.surfaces.length > 0 && <span className="text-tinta-3"> · faces {r.surfaces.join(", ")}</span>}
                    {r.notes && <span className="block text-apoio text-tinta-2">{r.notes}</span>}
                  </span>
                  <Badge tone={r.status === "PLANNED" ? "erro" : "info"}>{STATUS_LABEL[r.status]}</Badge>
                  <span className="w-full text-legenda text-tinta-3 sm:w-auto">{formatDateTime(r.createdAt)}{r.author ? ` · ${r.author}` : ""}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-legenda text-tinta-3">Registros não são apagados nem sobrescritos: o estado de cada dente é o registro mais recente.</p>
        </div>
      </div>

      {canWrite && (
        <aside className="self-start rounded-[var(--radius-painel)] border border-linha bg-superficie p-5 shadow-card xl:sticky xl:top-24">
          <h2 className="text-titulo text-tinta-1">Registrar</h2>
          <p className="mt-1 text-apoio text-tinta-3">
            {selected.length === 0 ? "Selecione um ou mais dentes no odontograma." : `Dentes: ${[...selected].sort((a, b) => a - b).join(", ")}`}
          </p>
          {selected.length === 1 && <p className="text-apoio text-tinta-3 first-letter:uppercase">{toothName(selected[0])}</p>}

          <fieldset className="mt-4">
            <legend className="mb-2 text-apoio font-medium text-tinta-2">Condição</legend>
            <div className="flex flex-wrap gap-1.5">
              {TOOTH_CONDITIONS.map((c) => (
                <button key={c.key} type="button" onClick={() => setCondition(c.key)} aria-pressed={condition === c.key} className={cx("min-h-8 rounded-full border px-3 py-1 text-apoio pointer-coarse:min-h-11", condition === c.key ? "border-acao bg-acao text-acao-texto" : "border-linha text-tinta-2 hover:bg-hover")}>
                  {c.label}
                </button>
              ))}
            </div>
          </fieldset>

          {usesSurfaces && (
            <fieldset className="mt-4">
              <legend className="mb-2 text-apoio font-medium text-tinta-2">Faces</legend>
              <div className="flex flex-wrap gap-1.5">
                {SURFACES.map((s) => (
                  <button key={s.key} type="button" title={s.label} onClick={() => setSurfaces((f) => (f.includes(s.key) ? f.filter((x) => x !== s.key) : [...f, s.key]))} aria-pressed={surfaces.includes(s.key)} className={cx("min-h-8 min-w-11 rounded-full border px-3 py-1 text-apoio pointer-coarse:min-h-11", surfaces.includes(s.key) ? "border-acao bg-acao-suave text-acao" : "border-linha text-tinta-2 hover:bg-hover")}>
                    {s.key}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-legenda text-tinta-3">O oclusal/incisal · M mesial · D distal · V vestibular · L lingual/palatina. Sem face marcada, vale para o dente todo.</p>
            </fieldset>
          )}

          <fieldset className="mt-4">
            <legend className="mb-2 text-apoio font-medium text-tinta-2">Situação</legend>
            <div className="space-y-1.5">
              {STATUS_OPTIONS.map((s) => (
                <label key={s.key} className={cx("flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2", status === s.key ? "border-acao bg-acao-suave" : "border-linha")}>
                  <input type="radio" name="status" checked={status === s.key} onChange={() => setStatus(s.key)} className="mt-1 accent-[var(--acao)]" />
                  <span className="text-apoio"><span className="text-tinta-1">{s.label}</span><span className="block text-legenda text-tinta-3">{s.hint}</span></span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="mt-4 block">
            <span className="mb-1.5 block text-apoio font-medium text-tinta-2">Observação</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={1000} className="campo" placeholder="Opcional" />
          </label>

          {msg && <div className="mt-3"><Alert tone={msg.tone}>{msg.text}</Alert></div>}

          {selected.length > 0 && !condition && <p className="mt-3 text-apoio text-tinta-3">Escolha a condição para registrar.</p>}
          <div className="mt-4 flex gap-2">
            <Button variant="primario" icon={pending ? Loader2 : Check} disabled={!selected.length || !condition || pending} onClick={submit} className="flex-1">
              {pending ? "Registrando…" : "Registrar"}
            </Button>
            {selected.length > 0 && <Button variant="fantasma" icon={X} onClick={() => setSelected([])}>Limpar</Button>}
          </div>
        </aside>
      )}
    </div>
  );
}
