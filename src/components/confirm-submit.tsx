"use client";

import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui";
import { Dialog } from "@/components/dialog";

/** Botão de formulário que pede confirmação antes de enviar. Use dentro do <form> da ação. */
export function ConfirmSubmit({ title, description, confirm, children, className, label }: { title: string; description?: ReactNode; confirm: string; children: ReactNode; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={button} type="button" onClick={() => setOpen(true)} className={className} aria-label={label} title={label} aria-haspopup="dialog">{children}</button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title} description={description}>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button onClick={() => setOpen(false)}>Voltar</Button>
          <Button variant="perigo" onClick={() => { setOpen(false); button.current?.form?.requestSubmit(); }}>{confirm}</Button>
        </div>
      </Dialog>
    </>
  );
}
