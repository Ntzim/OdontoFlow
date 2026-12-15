"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "@/components/ui";

/** icon: elemento já renderizado (ex.: <MapPin size={14} />), para poder vir de componente de servidor. */
export type TabItem = { href: string; label: string; icon?: ReactNode; exact?: boolean };

/** Abas em pílula (navegação entre sub-páginas). */
export function Tabs({ items, label }: { items: TabItem[]; label: string }) {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);
  // Traz a aba atual para a vista quando a barra é mais larga que a tela (sem rolar a página)
  useEffect(() => {
    const box = nav.current;
    const tab = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!box || !tab) return;
    const b = box.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    if (t.left < b.left || t.right > b.right) box.scrollLeft += t.left - b.left - (b.width - t.width) / 2;
  }, [pathname]);
  // Esmaece o lado em que ainda há abas escondidas
  useEffect(() => {
    const box = nav.current;
    if (!box) return;
    const mark = () => {
      const max = box.scrollWidth - box.clientWidth;
      box.dataset.mais = [box.scrollLeft > 4 && "esq", box.scrollLeft < max - 4 && "dir"].filter(Boolean).join(" ");
    };
    mark();
    const ro = new ResizeObserver(mark);
    ro.observe(box);
    box.addEventListener("scroll", mark, { passive: true });
    return () => {
      ro.disconnect();
      box.removeEventListener("scroll", mark);
    };
  }, []);
  return (
    <nav ref={nav} aria-label={label} className="abas rolagem-fina -mx-1 mb-4 overflow-x-auto px-1 pb-1 sm:mb-6">
      <ul className="inline-flex min-w-max gap-1 rounded-full border border-linha bg-superficie p-1 shadow-card">
        {items.map((t) => {
          const active = t.exact ? pathname === t.href : pathname === t.href || pathname.startsWith(t.href + "/");
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-apoio pointer-coarse:min-h-11 transition-colors",
                  active ? "bg-acao text-acao-texto" : "text-tinta-2 hover:bg-hover hover:text-tinta-1",
                )}
              >
                {t.icon}
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
