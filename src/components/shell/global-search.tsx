"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, Loader2, User } from "lucide-react";
import { cx } from "@/components/ui";
import { leaveSafely } from "@/components/unsaved";
import { useDismiss } from "./use-dismiss";

type Result = { id: string; title: string; subtitle: string; href: string };

export function GlobalSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [found, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const results = q.trim().length >= 2 ? found : [];
  useDismiss(box, open, close);

  // Atalho: Ctrl+K ou "/"
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement)?.tagName);
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/busca?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        if (res.ok) {
          setResults((await res.json()).results);
          setActive(0);
        }
      } catch {
        /* busca cancelada */
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const go = (r: Result) => {
    setOpen(false);
    setQ("");
    leaveSafely(() => router.push(r.href));
  };

  return (
    <div ref={box} className="relative max-w-[520px] max-sm:focus-within:absolute max-sm:focus-within:inset-x-4 max-sm:focus-within:top-1/2 max-sm:focus-within:-translate-y-1/2 max-sm:focus-within:z-10">
      <label className="busca flex h-10 items-center gap-2 rounded-full border border-linha bg-superficie px-3.5 text-tinta-3 transition focus-within:border-marca focus-within:shadow-[0_0_0_3px_var(--marca-suave)]">
        {loading ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Search size={16} aria-hidden />}
        <span className="sr-only">Buscar pacientes</span>
        <input
          ref={input}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            if (e.key === "Enter" && results[active]) go(results[active]);
          }}
          placeholder="Buscar paciente por nome, CPF ou telefone"
          enterKeyHint="search"
          className="h-full min-w-0 flex-1 bg-transparent text-corpo text-ellipsis text-tinta-1 outline-none placeholder:text-tinta-3"
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls="busca-resultados"
          aria-autocomplete="list"
          aria-activedescendant={open && results[active] ? `busca-${results[active].id}` : undefined}
          autoComplete="off"
        />
        <kbd className="hidden rounded-md border border-linha px-1.5 text-legenda text-tinta-3 md:inline">Ctrl K</kbd>
      </label>
      {open && q.trim().length >= 2 && !loading && (
        <div id="busca-resultados" role="listbox" className="absolute top-12 right-0 left-0 z-50 overflow-hidden rounded-2xl border border-linha bg-superficie p-1.5 shadow-modal">
          {results.length === 0 ? (
            <p className="px-3 py-3 text-corpo text-tinta-3">Nenhum paciente encontrado.</p>
          ) : (
            results.map((r, i) => (
              <button
                key={r.id}
                type="button"
                role="option"
                id={`busca-${r.id}`}
                tabIndex={-1}
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(r)}
                className={cx("flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left", i === active && "bg-hover")}
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-marca-suave text-marca"><User size={15} /></span>
                <span className="min-w-0">
                  <span className="block truncate text-corpo text-tinta-1">{r.title}</span>
                  <span className="block truncate text-legenda text-tinta-3">{r.subtitle}</span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
