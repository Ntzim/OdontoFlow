"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { History } from "lucide-react";
import type { StoredDraft } from "@/lib/drafts";
import { formatDateTime, formatTime } from "@/lib/format";
import type { ActionState } from "@/lib/action";
import { Button } from "@/components/ui";
import { registerFlush } from "@/components/unsaved";

type Data = Record<string, unknown>;
type Status = { kind: "idle" } | { kind: "saving" } | { kind: "error" } | { kind: "saved"; at: string };

/**
 * Guarda no servidor o que está sendo digitado, pouco depois de cada pausa e ao sair da tela.
 * `stored` é o rascunho achado ao abrir. Se a ficha foi salva depois dele, não entra sozinho: a pessoa escolhe.
 */
export function useDraft({ patientId, draftKey, base, stored, enabled, state }: { patientId: string; draftKey: string; base: string; stored: StoredDraft | null; enabled: boolean; state: ActionState }) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [found, setFound] = useState<"restored" | "conflict" | null>(() => (!enabled || !stored ? null : stored.base === base ? "restored" : "conflict"));
  const latest = useRef<Data | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const paused = useRef(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const inFlight = useRef(0);
  const flushRef = useRef<() => void>(() => {});
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) {
      setFound(null);
      setStatus({ kind: "idle" });
    }
  }

  const call = useCallback((method: "PUT" | "DELETE", data?: Data) => {
    const body = JSON.stringify({ patientId, key: draftKey, base, data });
    // O navegador só deixa terminar depois da saída pedidos de até 64 KB
    return fetch("/api/rascunhos", { method, keepalive: body.length < 20_000, headers: { "Content-Type": "application/json" }, body });
  }, [patientId, draftKey, base]);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const data = latest.current;
    if (!data || paused.current) return;
    latest.current = null;
    setStatus({ kind: "saving" });
    // Um pedido por vez, na ordem em que foi digitado
    inFlight.current++;
    queue.current = queue.current.then(async () => {
      try {
        const res = await call("PUT", data);
        if (!res.ok) throw new Error(String(res.status));
        const { at } = (await res.json()) as { at: string };
        setStatus(latest.current ? { kind: "saving" } : { kind: "saved", at });
      } catch {
        latest.current ??= data; // tenta de novo na próxima pausa ou na saída
        setStatus({ kind: "error" });
        if (!paused.current) timer.current = setTimeout(() => flushRef.current(), 15_000);
      } finally {
        inFlight.current--;
      }
    });
  }, [call]);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  const accept = (data: Data) => {
    setFound("restored");
    store(data);
  };
  const save = (data: Data) => {
    if (enabled && found !== "conflict") store(data);
  };
  const store = (data: Data) => {
    latest.current = data;
    setStatus({ kind: "saving" });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flushRef.current(), 1500);
  };

  // Ao sair da tela, esconder a aba ou fechar: guarda na hora
  useEffect(() => {
    const hide = () => document.visibilityState === "hidden" && flushRef.current();
    const now = () => flushRef.current();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", now);
    const off = registerFlush(now);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", now);
      off();
      now();
    };
  }, []);

  // Enquanto o registro é enviado, o rascunho para; se houver erro, volta a guardar
  useEffect(() => {
    paused.current = false;
    if (state.ok) latest.current = null; // a ação já apagou o rascunho
    else if (latest.current) timer.current = setTimeout(() => flushRef.current(), 1500);
  }, [state]);
  const pause = () => {
    paused.current = true;
    clearTimeout(timer.current);
  };
  // Gravação que ainda estava a caminho quando o registro foi salvo não pode ressuscitar o rascunho
  useEffect(
    () => () => {
      if (paused.current && inFlight.current) void queue.current.then(() => call("DELETE")).catch(() => {});
    },
    [call],
  );

  const discard = async () => {
    pause();
    latest.current = null;
    await queue.current;
    const res = await call("DELETE").catch(() => null);
    paused.current = false;
    if (!res?.ok) return false;
    setFound(null);
    setStatus({ kind: "idle" });
    return true;
  };

  return { status, kept: found === "conflict" ? ("no" as const) : status.kind === "saved" ? ("yes" as const) : status.kind === "saving" ? ("saving" as const) : ("no" as const), found, accept, save, pause, discard };
}

export function DraftBanner({ stored, found, onUse, onDiscard }: { stored: StoredDraft | null; found: "restored" | "conflict" | null; onUse: () => void; onDiscard: () => Promise<boolean> }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!stored || !found) return null;
  const discard = async () => {
    setBusy(true);
    setFailed(!(await onDiscard()));
    setBusy(false);
  };
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-aviso-suave px-4 py-3 text-corpo text-tinta-1">
      <p className="flex min-w-[min(100%,16rem)] flex-1 items-start gap-2">
        <History size={16} className="mt-0.5 shrink-0 text-aviso" aria-hidden />
        <span>
          {found === "restored" ? <>Recuperamos o que você estava preenchendo em <span className="num">{formatDateTime(stored.at)}</span>. Ainda não foi registrado.</> : <>Há um rascunho de <span className="num">{formatDateTime(stored.at)}</span>, mas esta ficha foi salva depois dele. Abaixo está a versão salva.</>}
          {failed && <b className="block font-medium text-erro">Não deu para descartar agora. Tente de novo.</b>}
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        {found === "conflict" && <Button size="sm" onClick={onUse}>Usar o rascunho</Button>}
        <Button size="sm" variant="fantasma" disabled={busy} onClick={discard}>Descartar rascunho</Button>
      </div>
    </div>
  );
}

export function DraftStatus({ status }: { status: Status }) {
  if (status.kind === "idle") return null;
  return <>{status.kind === "saving" ? "Guardando rascunho…" : status.kind === "error" ? "O rascunho ainda não foi guardado" : <>Rascunho guardado às <span className="num">{formatTime(new Date(status.at))}</span></>}</>;
}
