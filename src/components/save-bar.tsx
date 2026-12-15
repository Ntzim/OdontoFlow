"use client";

import type { ReactNode } from "react";
import { PencilLine } from "lucide-react";
import { cx } from "@/components/ui";

/** Barra de salvar presa ao rodapé do formulário. No celular some o texto de apoio; fica só a situação do rascunho, quando há. */
export function SaveBar({ dirty, note, draft, children }: { dirty?: boolean; note?: string; draft?: ReactNode; children: ReactNode }) {
  return (
    <div className="barra-salvar sticky z-10 flex flex-wrap items-center justify-end gap-x-3 gap-y-1.5 rounded-[var(--radius-card)] border border-linha bg-superficie/95 p-2 shadow-elevada backdrop-blur">
      <p className={cx("mr-auto min-w-0 pl-3 text-apoio text-tinta-3", !(dirty && draft) && "hidden sm:block")}>
        {dirty ? <span className="inline-flex items-center gap-1.5 font-medium text-aviso"><PencilLine size={14} aria-hidden /> {draft ?? "Alterações não salvas"}</span> : note}
      </p>
      <div className="flex flex-1 flex-wrap items-center justify-end gap-2 sm:flex-none">{children}</div>
    </div>
  );
}
