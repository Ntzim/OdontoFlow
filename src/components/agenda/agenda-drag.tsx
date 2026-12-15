"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { moveAppointmentAction } from "@/server/actions/agenda";
import { initialState, type ActionState } from "@/lib/action";
import { dayLabel, fmtMinutes, snapStart, todayLocal, dateToLocal } from "@/lib/agenda";
import { Alert, Button, LinkButton } from "@/components/ui";
import { Dialog } from "@/components/dialog";
import { unconfirmed, watched } from "@/components/safe-action";
import { FormFeedback } from "@/components/feedback";

type Move = { id: string; name: string; fromDay: string; from: number; duration: number; day: string; start: number };
type Ghost = { left: number; top: number; width: number; height: number; label: string };

/**
 * Arrastar para remarcar, com mouse ou caneta. Nada muda sem confirmar. No toque o gesto rola a página;
 * ali, e no teclado, o caminho é abrir a consulta e usar "Remarcar".
 */
export function AgendaDrag({ enabled, minM, maxM, pxPerMin, className, children }: { enabled: boolean; minM: number; maxM: number; pxPerMin: number; className?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const stop = useRef<(() => void) | null>(null);
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const [move, setMove] = useState<Move | null>(null);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<ActionState>(initialState);
  const [pending, start] = useTransition();

  useEffect(() => () => stop.current?.(), []);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!enabled || e.button !== 0 || e.pointerType === "touch" || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const card = (e.target as Element).closest<HTMLElement>("[data-mover]");
    if (!card || !root.current) return;
    const { mover: id, dia, inicio, fim, nome } = card.dataset as Record<string, string>;
    const from = Number(inicio);
    const duration = Number(fim) - from;
    const origin = { x: e.clientX, y: e.clientY };
    const grab = e.clientY - card.getBoundingClientRect().top; // ponto do cartão em que pegou
    let last = origin;
    let dragging = false;
    let target: { day: string; start: number } | null = null;

    const update = () => {
      const box = root.current!.getBoundingClientRect();
      const col = [...root.current!.querySelectorAll<HTMLElement>("[data-coluna]")].find((c) => {
        const r = c.getBoundingClientRect();
        return last.x >= r.left && last.x < r.right;
      });
      const r = col?.getBoundingClientRect();
      if (!col || !r || last.y < r.top - 24 || last.y > r.bottom + 24) {
        target = null;
        setGhost(null);
        return;
      }
      const at = snapStart(minM + (last.y - grab - r.top) / pxPerMin, duration, minM, maxM);
      target = { day: col.dataset.coluna!, start: at };
      setGhost({ left: r.left - box.left + 4, top: r.top - box.top + (at - minM) * pxPerMin, width: r.width - 8, height: duration * pxPerMin - 2, label: `${fmtMinutes(at)}–${fmtMinutes(at + duration)}` });
    };
    const onMove = (ev: PointerEvent) => {
      last = { x: ev.clientX, y: ev.clientY };
      if (!dragging && Math.hypot(last.x - origin.x, last.y - origin.y) < 6) return;
      if (!dragging) {
        dragging = true;
        card.style.opacity = "0.45";
        document.body.style.cursor = "grabbing";
        document.body.style.userSelect = "none";
      }
      update();
    };
    const onScroll = () => dragging && update();
    const finish = () => {
      stop.current = null;
      card.style.opacity = "";
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      setGhost(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", finish);
      window.removeEventListener("blur", finish);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", onScroll, true);
    };
    // Depois de arrastar, soltar não pode abrir a consulta nem marcar outra no lugar
    const swallowClick = () => {
      const block = (ev: MouseEvent) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      window.addEventListener("click", block, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", block, true), 50);
    };
    const onUp = () => {
      const drop = target;
      const moved = dragging;
      finish();
      if (!moved) return;
      swallowClick();
      if (!drop || (drop.day === dia && drop.start === from)) return;
      setState(initialState);
      setMove({ id, name: nome, fromDay: dia, from, duration, ...drop });
      setOpen(true);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape" || !dragging) return;
      ev.preventDefault();
      finish();
      window.addEventListener("pointerup", swallowClick, { once: true });
    };
    stop.current = finish;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", finish);
    window.addEventListener("blur", finish);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", onScroll, true);
  };

  const confirm = () =>
    start(async () => {
      if (!move) return;
      const r = await watched(moveAppointmentAction(move.id, move.day, fmtMinutes(move.start))).catch(async (e) => ({ error: await unconfirmed(e) }) as ActionState);
      setState(r);
      if (r.ok) setOpen(false);
    });
  const when = (day: string, m: number, d: number) => `${dayLabel(day, { weekday: "long", day: "numeric", month: "long" })}, ${fmtMinutes(m)}–${fmtMinutes(m + d)}`;
  const today = todayLocal();
  const past = open && move && (move.day < today || (move.day === today && move.start < dateToLocal(new Date()).minutes));

  return (
    <>
      <div ref={root} className={`relative ${className ?? ""}`} onPointerDown={onPointerDown} onDragStart={(e) => enabled && (e.target as Element).closest("[data-mover]") && e.preventDefault()}>
        {children}
        {ghost && (
          <div aria-hidden className="pointer-events-none absolute z-[5] overflow-hidden rounded-xl border-2 border-dashed border-acao bg-acao-suave/80 px-2 py-0.5 text-legenda font-medium text-acao" style={{ left: ghost.left, top: ghost.top, width: ghost.width, height: ghost.height }}>
            <span className="num">{ghost.label}</span>
          </div>
        )}
      </div>
      {state.ok && <FormFeedback state={state} />}
      <Dialog
        open={open}
        onClose={() => !pending && setOpen(false)}
        title={`Remarcar ${move?.name ?? "consulta"}?`}
        description={move && (
          <dl className="space-y-1">
            <div className="flex gap-2"><dt className="w-10 shrink-0 text-tinta-3">De</dt><dd>{when(move.fromDay, move.from, move.duration)}</dd></div>
            <div className="flex gap-2"><dt className="w-10 shrink-0 text-tinta-3">Para</dt><dd className="font-medium text-tinta-1">{when(move.day, move.start, move.duration)}</dd></div>
          </dl>
        )}
      >
        <p className="mt-3 text-apoio text-tinta-3">{past ? "Atenção: esse horário já passou. " : ""}O paciente não é avisado automaticamente.</p>
        {state.error && <div className="mt-3"><Alert tone="erro">{state.error}</Alert></div>}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="fantasma" disabled={pending} onClick={() => setOpen(false)}>Manter como estava</Button>
          {state.error && move ? (
            <LinkButton href={`/agenda/${move.id}?editar=1`} variant="primario">Abrir a consulta</LinkButton>
          ) : (
            <Button variant="primario" disabled={pending} onClick={confirm}>{pending ? "Remarcando…" : "Remarcar"}</Button>
          )}
        </div>
      </Dialog>
    </>
  );
}
