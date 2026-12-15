"use client";

import { useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import { SlidersHorizontal, X } from "lucide-react";
import { Dialog } from "@/components/dialog";
import { buttonClass } from "@/components/ui";

/** Estado de painel que fecha sozinho quando a tela muda. */
export function useSheet() {
  const here = `${usePathname()}?${useSearchParams()}`;
  const [openAt, setOpenAt] = useState<string | null>(null);
  return { open: openAt === here, show: () => setOpenAt(here), close: () => setOpenAt(null) };
}

/**
 * Filtros: na própria página a partir de 640 px; no celular, atrás de um botão que abre um painel.
 * `active` diz qual filtro está valendo e `clear` é o endereço sem ele, para ninguém ler uma lista filtrada achando que é a completa.
 * Pode ficar dentro do <form> da busca: os campos são enviados com o painel aberto ou fechado.
 */
export function FilterSheet({ title = "Filtros", label = "Filtros", active, clear, children }: { title?: string; label?: string; active?: string; clear?: string; children: ReactNode }) {
  const { open, show, close } = useSheet();
  return (
    <>
      <button type="button" onClick={show} aria-haspopup="dialog" className={buttonClass(active ? "suave" : "secundario", "md", "min-h-11 shrink-0 sm:hidden")}>
        <SlidersHorizontal size={16} aria-hidden /> {label}
      </button>
      {active && (
        <p className="order-last flex w-full items-center gap-1 text-apoio text-tinta-2 sm:hidden">
          <span className="min-w-0">Mostrando: <b className="font-medium text-tinta-1">{active}</b></span>
          {clear && <Link href={clear} className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 font-medium text-marca"><X size={14} aria-hidden /> Limpar</Link>}
        </p>
      )}
      {!open && <div className="hidden sm:contents">{children}</div>}
      <Dialog open={open} onClose={close} title={title} closable className="sm:hidden">
        {/* tocar no filtro que já vale não muda o endereço: fecha aqui */}
        {open && <div className="mt-4 flex flex-col gap-4" onClick={(e) => (e.target as Element).closest("a") && close()}>{children}</div>}
      </Dialog>
    </>
  );
}
