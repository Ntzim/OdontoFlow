"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cx } from "@/components/ui";

/**
 * Diálogo sobre a página, feito com <dialog> nativo: o navegador prende o foco,
 * fecha com Esc, deixa o fundo inerte e devolve o foco a quem abriu. No celular sobe da borda de baixo.
 */
export function Dialog({ open, onClose, title, description, children, className, closable }: { open: boolean; onClose: () => void; title: string; description?: ReactNode; children?: ReactNode; className?: string; closable?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-t`}
      aria-describedby={description ? `${id}-d` : undefined}
      onClose={() => !ref.current?.open && onClose()} // o aviso de fechamento chega depois: ignora se já reabriu
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={cx("folha m-auto w-[min(440px,calc(100vw-2rem))] rounded-[var(--radius-card)] border border-linha bg-superficie p-0 text-tinta-1 shadow-modal", className)}
    >
      <div className="p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 id={`${id}-t`} className="text-titulo font-medium">{title}</h2>
          {closable && <button type="button" onClick={onClose} aria-label="Fechar" className="-my-2 -mr-2 inline-flex size-11 items-center justify-center rounded-full text-tinta-2 hover:bg-hover"><X size={18} aria-hidden /></button>}
        </div>
        {description && <div id={`${id}-d`} className="mt-2 text-corpo text-tinta-2">{description}</div>}
        {children}
      </div>
    </dialog>
  );
}
