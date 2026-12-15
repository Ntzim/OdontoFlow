"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { NAV } from "@/lib/nav";
import { can } from "@/lib/permissions";
import type { Role } from "@/generated/prisma/enums";
import { Logo, LogoMark } from "@/components/logo";
import { Avatar, cx, LinkButton } from "@/components/ui";
import { GlobalSearch } from "./global-search";
import { Notifications, type AlertItem } from "./notifications";
import { ThemeToggle } from "./theme-toggle";
import { ProfileMenu } from "./profile-menu";
import { MobileNav, QuickCreate, isActive } from "./mobile-nav";
import { useMiniMenu } from "./prefs";
import { UnsavedGuard } from "@/components/unsaved";
import { Toaster } from "@/components/toast";
import { ConnectionBar } from "@/components/connection";

export type ShellUser = { name: string; email: string; role: Role; subtitle: string };

export function AppShell({ user, alerts, children }: { user: ShellUser; alerts: AlertItem[]; children: ReactNode }) {
  const pathname = usePathname();
  const [mini, setMini] = useMiniMenu();
  const toggleMini = () => setMini(!mini);


  const sidebar = (compact: boolean) => (
    <nav aria-label="Menu principal" className="flex h-full flex-col">
      <div className={cx("flex items-center pb-4", compact ? "justify-center" : "px-1")}>
        <Link href="/" aria-label="consultório OdontoFlow, início">{compact ? <LogoMark /> : <Logo />}</Link>
      </div>
      <div className="rolagem-fina -mx-1 flex-1 overflow-y-auto px-1">
        {NAV.map((section) => {
          const items = section.items.filter((i) => !i.permission || can(user.role, i.permission));
          if (!items.length) return null;
          return (
            <div key={section.group} className="mb-3">
              {!compact && <p className="px-3 pt-3 pb-1.5 text-legenda text-tinta-3">{section.group}</p>}
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(pathname, item.href);
                  const cls = cx(
                    "group flex items-center gap-3 rounded-2xl text-corpo transition-colors lg:[@media(max-height:820px)]:h-9",
                    compact ? "h-11 justify-center" : "h-11 px-3",
                    active ? "bg-acao text-acao-texto shadow-sm" : item.ready ? "text-tinta-2 hover:bg-superficie hover:text-tinta-1" : "cursor-not-allowed text-tinta-3/70",
                  );
                  const content = (
                    <>
                      <Icon size={18} strokeWidth={1.8} aria-hidden className="shrink-0" />
                      {!compact && <span className="flex-1 truncate">{item.label}</span>}
                      {!compact && !item.ready && (
                        <span className="rounded-full bg-rebaixo px-2 py-0.5 text-legenda text-tinta-3">Fase {item.phase}</span>
                      )}
                    </>
                  );
                  return (
                    <li key={item.href}>
                      {item.ready ? (
                        <Link href={item.href} className={cls} aria-current={active ? "page" : undefined} title={compact ? item.label : undefined}>
                          {content}
                        </Link>
                      ) : (
                        <span className={cls} aria-disabled="true" title={`${item.label}: disponível na fase ${item.phase}`}>
                          {content}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      <div className="pt-3">
        <Link
          href="/configuracoes"
          className={cx("flex items-center gap-3 rounded-2xl border border-linha bg-superficie p-2.5 transition hover:border-linha-forte", compact && "justify-center")}
          title={compact ? user.name : undefined}
        >
          <Avatar name={user.name} size={34} />
          {!compact && (
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-corpo font-medium text-tinta-1">{user.name}</span>
              <span className="block truncate text-legenda text-tinta-3">{user.subtitle}</span>
            </span>
          )}
        </Link>
      </div>
    </nav>
  );

  return (
    <div className={cx("min-h-dvh lg:grid", mini ? "lg:grid-cols-[96px_1fr]" : "lg:grid-cols-[284px_1fr]")}>
      <a href="#conteudo" className="sr-only z-50 rounded-full bg-acao px-4 py-2 text-corpo text-acao-texto focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Pular para o conteúdo</a>
      {/* Menu lateral solto da borda (desktop) */}
      <aside className="relative hidden lg:block nao-imprime">
        <div className="sticky top-0 h-dvh p-3 pr-0">
          <div className={cx("h-full rounded-[26px] border border-linha bg-sidebar shadow-card", mini ? "p-3" : "p-4")}>{sidebar(mini)}</div>
          <button
            type="button"
            onClick={toggleMini}
            aria-label={mini ? "Expandir menu" : "Recolher menu"}
            className="absolute top-1/2 -right-3 z-10 hidden h-12 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-linha bg-superficie text-tinta-2 shadow-card hover:text-tinta-1 lg:flex"
          >
            {mini ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="cabecalho sticky top-0 z-30 bg-fundo/85 backdrop-blur-md nao-imprime">
          <div className="mx-auto relative flex h-14 max-w-[1320px] items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:h-[72px] lg:px-8">
            <div className="min-w-0 flex-1">
              <GlobalSearch />
            </div>
            <Suspense><QuickCreate role={user.role} /></Suspense>
            <ThemeToggle />
            <Notifications alerts={alerts} />
            <ProfileMenu user={user} />
            {can(user.role, "patients.write") && (
              <LinkButton href="/pacientes/novo" variant="primario" icon={Plus} className="hidden lg:inline-flex">
                Novo paciente
              </LinkButton>
            )}
          </div>
          <ConnectionBar />
        </header>
        <main id="conteudo" tabIndex={-1} className="mx-auto max-w-[1320px] px-4 pt-3 pb-[calc(var(--nav)+2rem)] outline-none lg:pt-4 lg:pb-16 sm:px-6 lg:px-8 entra">{children}</main>
      </div>
      <Suspense><MobileNav role={user.role} /></Suspense>
      <UnsavedGuard />
      <Toaster />
    </div>
  );
}
