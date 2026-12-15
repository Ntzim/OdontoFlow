"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { cx } from "@/components/ui";
import { useDismiss } from "./use-dismiss";

export type AlertItem = { id: string; title: string; detail: string; href: string; tone: "aviso" | "erro" | "info" };

const DOT = { aviso: "bg-aviso", erro: "bg-erro", info: "bg-info" };

export function Notifications({ alerts }: { alerts: AlertItem[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(box, open, close);
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Avisos${alerts.length ? ` (${alerts.length})` : ""}`}
        aria-expanded={open}
        className="relative inline-flex h-10 w-10 shrink-0 pointer-coarse:size-11 items-center justify-center rounded-full border border-linha bg-superficie text-tinta-2 hover:border-linha-forte hover:text-tinta-1"
      >
        <Bell size={17} strokeWidth={1.9} />
        {alerts.length > 0 && (
          <span aria-hidden className="num absolute -top-1 -right-1 min-w-[18px] rounded-full bg-erro px-1 text-center text-legenda leading-[18px] font-medium text-superficie">
            {alerts.length > 99 ? "99+" : alerts.length}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute top-12 right-0 z-50 w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl border border-linha bg-superficie p-2 shadow-modal">
          <p className="px-3 pt-2 pb-2 text-apoio font-medium text-tinta-1">Avisos</p>
          {alerts.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-3 py-8 text-center text-corpo text-tinta-3">
              <BellOff size={20} aria-hidden /> Nada pendente por agora.
            </div>
          ) : (
            <ul className="rolagem-fina max-h-[60vh] overflow-y-auto">
              {alerts.map((a) => (
                <li key={a.id}>
                  <Link href={a.href} onClick={close} className="flex gap-3 rounded-xl px-3 py-2.5 hover:bg-hover">
                    <span className={cx("mt-1.5 h-2 w-2 shrink-0 rounded-full", DOT[a.tone])} aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-corpo text-tinta-1">{a.title}</span>
                      <span className="block text-legenda text-tinta-3">{a.detail}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
