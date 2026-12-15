"use client";

import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Avatar, cx } from "@/components/ui";

type Result = { id: string; title: string; subtitle: string };

/** Busca de paciente com o mesmo endpoint da busca global; guarda o id num campo oculto. */
export function PatientPicker({ name = "patientId", initial, error, id, ...aria }: { name?: string; id?: string; "aria-describedby"?: string; "aria-required"?: boolean; initial?: { id: string; name: string } | null; error?: string }) {
  const [selected, setSelected] = useState(initial ?? null);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const search = (value: string) => {
    setQ(value);
    if (timer.current) clearTimeout(timer.current);
    if (value.trim().length < 2) {
      setResults([]);
      return;
    }
    timer.current = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await fetch(`/api/busca?q=${encodeURIComponent(value.trim())}`);
        const j = (await r.json()) as { results: Result[] };
        setResults(j.results ?? []);
      } finally {
        setLoading(false);
      }
    }, 250);
  };

  if (selected) {
    return (
      <div className={cx("flex items-center gap-3 rounded-2xl border px-3 py-2", error ? "border-erro" : "border-linha")}>
        <input type="hidden" name={name} value={selected.id} />
        <Avatar name={selected.name} size={30} />
        <span className="flex-1 text-corpo">{selected.name}</span>
        <button type="button" onClick={() => setSelected(null)} className="inline-flex items-center gap-1 min-h-9 pointer-coarse:min-h-11 rounded-full px-3 py-1 text-apoio text-tinta-2 hover:bg-hover"><X size={13} /> Trocar</button>
      </div>
    );
  }
  return (
    <div className="relative">
      <input type="hidden" name={name} value="" />
      <label className={cx("busca flex h-11 items-center gap-2 rounded-2xl border px-3.5 focus-within:border-marca", error ? "border-erro" : "border-borda-campo")}>
        <Search size={16} className="text-tinta-3" aria-hidden />
                <input id={id} {...aria} aria-invalid={error ? true : undefined} value={q} onChange={(e) => search(e.target.value)} placeholder="Digite nome, CPF, telefone ou nº do prontuário" className="min-w-0 flex-1 bg-transparent text-corpo outline-none" autoComplete="off" />
      </label>
      {(results.length > 0 || (q.trim().length >= 2 && !loading)) && (
        <ul className="absolute inset-x-0 top-12 z-20 max-h-72 overflow-auto rounded-2xl border border-linha bg-superficie p-1 shadow-elevada" role="listbox">
          {results.length === 0 ? (
            <li className="px-3 py-2 text-apoio text-tinta-3">Nenhum paciente encontrado. <a className="text-marca underline" href="/pacientes/novo" target="_blank" rel="noopener">Cadastrar</a></li>
          ) : (
            results.map((r) => (
              <li key={r.id}>
                <button type="button" role="option" aria-selected={false} onClick={() => { setSelected({ id: r.id, name: r.title }); setResults([]); setQ(""); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-hover">
                  <Avatar name={r.title} size={28} />
                  <span><span className="block text-corpo">{r.title}</span><span className="block text-legenda text-tinta-3">{r.subtitle}</span></span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
