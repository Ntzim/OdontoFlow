"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { CheckCircle2, X } from "lucide-react";

type Toast = { id: number; text: string };
const EMPTY: Toast[] = [];
let toasts: Toast[] = EMPTY;
let seq = 0;
const listeners = new Set<() => void>();
const set = (next: Toast[]) => {
  toasts = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Confirmação curta, visível em qualquer ponto da página. Erros não vão aqui: ficam junto do formulário. */
export const toast = (text: string) => set([...toasts.slice(-2), { id: ++seq, text }]);
const dismiss = (id: number) => set(toasts.filter((t) => t.id !== id));

function Item({ t }: { t: Toast }) {
  const [hold, setHold] = useState(false);
  useEffect(() => {
    if (hold) return;
    const timer = setTimeout(() => dismiss(t.id), 6000);
    return () => clearTimeout(timer);
  }, [hold, t.id]);
  return (
    <li onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)} className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-linha bg-superficie py-2 pr-2 pl-4 text-corpo text-tinta-1 shadow-elevada entra">
      <CheckCircle2 size={18} className="shrink-0 text-ok" aria-hidden />
      <span className="flex-1">{t.text}</span>
      <button type="button" onClick={() => dismiss(t.id)} aria-label="Fechar aviso" className="inline-flex size-9 pointer-coarse:size-11 items-center justify-center rounded-full text-tinta-3 hover:bg-hover hover:text-tinta-1"><X size={15} aria-hidden /></button>
    </li>
  );
}

export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => toasts, () => EMPTY);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 top-[calc(4.25rem+env(safe-area-inset-top))] z-50 flex justify-center sm:right-6 sm:left-auto lg:top-20 nao-imprime">
      <ul className="w-full max-w-sm space-y-2">{list.map((t) => <Item key={t.id} t={t} />)}</ul>
    </div>
  );
}
