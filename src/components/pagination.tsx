import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cx } from "@/components/ui";

export function Pagination({ page, pages, total, href }: { page: number; pages: number; total: number; href: (p: number) => string }) {
  if (pages <= 1) return <p className="mt-4 text-apoio text-tinta-3">{total} {total === 1 ? "registro" : "registros"}</p>;
  const btn = "inline-flex h-9 items-center pointer-coarse:min-h-11 gap-1 rounded-full border border-linha px-3 text-apoio text-tinta-2 hover:bg-hover";
  return (
    <nav aria-label="Paginação" className="mt-4 flex items-center justify-between gap-3">
      <p className="text-apoio text-tinta-3">{total} registros · página {page} de {pages}</p>
      <div className="flex gap-2">
        {page > 1 ? <Link className={btn} href={href(page - 1)}><ChevronLeft size={14} /> Anterior</Link> : <span className={cx(btn, "cursor-not-allowed border-dashed text-tinta-3 hover:bg-transparent")} aria-disabled="true"><ChevronLeft size={14} /> Anterior</span>}
        {page < pages ? <Link className={btn} href={href(page + 1)}>Próxima <ChevronRight size={14} /></Link> : <span className={cx(btn, "cursor-not-allowed border-dashed text-tinta-3 hover:bg-transparent")} aria-disabled="true">Próxima <ChevronRight size={14} /></span>}
      </div>
    </nav>
  );
}
