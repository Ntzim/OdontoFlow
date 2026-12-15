"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarPlus, ClipboardPen, FilePlus2, LayoutGrid, Moon, Plus, Sun, UserPlus } from "lucide-react";
import { NAV } from "@/lib/nav";
import { can } from "@/lib/permissions";
import type { Role } from "@/generated/prisma/enums";
import { Dialog } from "@/components/dialog";
import { useSheet } from "@/components/sheet";
import { cx, IconButton } from "@/components/ui";
import { useDarkTheme } from "./prefs";

const MAIN = ["/", "/agenda", "/pacientes", "/documentos"];
export const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));

/** Barra inferior do celular e do tablet: quatro módulos do dia a dia e "Mais" com todos os outros. */
export function MobileNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const more = useSheet();
  const [dark, setDark] = useDarkTheme();
  const allowed = NAV.map((s) => ({ ...s, items: s.items.filter((i) => i.ready && (!i.permission || can(role, i.permission))) }));
  const main = MAIN.flatMap((href) => allowed.flatMap((s) => s.items).filter((i) => i.href === href));
  const rest = allowed.map((s) => ({ ...s, items: s.items.filter((i) => !main.includes(i)) })).filter((s) => s.items.length);
  const inMore = !main.some((i) => isActive(pathname, i.href));
  const item = (active: boolean) => cx("item-nav flex h-full w-full flex-col items-center justify-center gap-0.5 text-legenda select-none", active ? "font-medium text-acao" : "text-tinta-2");
  const pill = (active: boolean) => cx("inline-flex h-7 w-12 items-center justify-center rounded-full transition-colors", active && "bg-acao text-acao-texto");

  return (
    <>
      <nav aria-label="Menu principal" className="barra-inferior fixed inset-x-0 bottom-0 z-30 border-t border-linha bg-superficie lg:hidden nao-imprime">
        <ul className="mx-auto grid h-full max-w-xl grid-cols-5">
          {main.map((i) => {
            const active = isActive(pathname, i.href);
            return (
              <li key={i.href}>
                <Link href={i.href} aria-current={active ? "page" : undefined} className={item(active)}>
                  <span className={pill(active)}><i.icon size={19} strokeWidth={1.8} aria-hidden /></span>
                  {i.href === "/" ? "Início" : i.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={more.show} aria-haspopup="dialog" aria-expanded={more.open} className={item(inMore)}>
              <span className={pill(inMore)}><LayoutGrid size={19} strokeWidth={1.8} aria-hidden /></span>
              Mais
            </button>
          </li>
        </ul>
      </nav>
      <Dialog open={more.open} onClose={more.close} title="Mais" closable className="lg:hidden">
        {more.open && (
          <div className="mt-2">
            {rest.map((s) => (
              <section key={s.group} className="mt-3">
                <h3 className="px-1 pb-1.5 text-legenda text-tinta-3">{s.group}</h3>
                <ul className="grid grid-cols-2 gap-2">
                  {s.items.map((i) => {
                    const active = isActive(pathname, i.href);
                    return (
                      <li key={i.href}>
                        <Link href={i.href} onClick={() => pathname === i.href && more.close()} aria-current={active ? "page" : undefined} className={cx("flex min-h-14 items-center gap-2.5 rounded-2xl border px-3 py-2 text-corpo leading-tight", active ? "border-acao bg-acao text-acao-texto" : "border-linha text-tinta-1 hover:bg-hover")}>
                          <i.icon size={18} strokeWidth={1.8} aria-hidden className="shrink-0" /> <span className="min-w-0 [overflow-wrap:anywhere]">{i.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            <button type="button" onClick={() => setDark(!dark)} className="mt-4 flex min-h-12 w-full items-center gap-2.5 rounded-2xl bg-rebaixo px-3 text-corpo text-tinta-1">
              {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />} {dark ? "Usar tema claro" : "Usar tema escuro"}
            </button>
          </div>
        )}
      </Dialog>
    </>
  );
}

/** Ação rápida do celular. Dentro da ficha de um paciente, já abre para ele. */
export function QuickCreate({ role }: { role: Role }) {
  const pathname = usePathname();
  const sheet = useSheet();
  const id = /^\/pacientes\/(?!novo|relacionamento)([^/]+)/.exec(pathname)?.[1];
  const of = id ? `?paciente=${id}` : "";
  const note = id ? "deste paciente" : undefined;
  const items = [
    can(role, "schedule.write") && { href: `/agenda/nova${of}`, label: "Nova consulta", icon: CalendarPlus, note },
    can(role, "clinical.write") && { href: id ? `/pacientes/${id}/prontuario?nova=1#nova-evolucao` : "/prontuarios", label: "Registrar atendimento", icon: ClipboardPen, note: note ?? "escolha o paciente na lista" },
    can(role, "documents.issue") && { href: `/documentos/novo${of}`, label: "Novo documento", icon: FilePlus2, note },
    can(role, "patients.write") && { href: "/pacientes/novo", label: "Novo paciente", icon: UserPlus, note: undefined },
  ].filter((i) => !!i);
  if (!items.length) return null;
  return (
    <>
      <IconButton icon={Plus} label="Criar" onClick={sheet.show} aria-haspopup="dialog" className="border-transparent bg-acao text-acao-texto hover:bg-acao-hover hover:text-acao-texto lg:hidden" />
      <Dialog open={sheet.open} onClose={sheet.close} title="Criar" closable className="lg:hidden">
        {sheet.open && (
          <ul className="mt-3 space-y-2">
            {items.map((i) => (
              <li key={i.label}>
                <Link href={i.href} onClick={sheet.close} className="flex min-h-14 items-center gap-3 rounded-2xl border border-linha px-3 py-2 text-corpo text-tinta-1 hover:bg-hover">
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-marca-suave text-marca"><i.icon size={17} aria-hidden /></span>
                  <span>{i.label}{i.note && <span className="block text-apoio text-tinta-3">{i.note}</span>}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Dialog>
    </>
  );
}
