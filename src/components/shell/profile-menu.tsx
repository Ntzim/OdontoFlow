"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { LogOut, Settings, UserRound } from "lucide-react";
import { Avatar } from "@/components/ui";
import { ROLE_LABEL } from "@/lib/permissions";
import { logoutAction } from "@/server/actions/auth";
import { useDismiss } from "./use-dismiss";
import type { ShellUser } from "./app-shell";

export function ProfileMenu({ user }: { user: ShellUser }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(box, open, close);
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label="Meu perfil" aria-expanded={open} className="block shrink-0 rounded-full pointer-coarse:p-0.5 ring-offset-2 ring-offset-fundo hover:ring-2 hover:ring-linha-forte">
        <Avatar name={user.name} size={40} />
      </button>
      {open && (
        <div className="absolute top-12 right-0 z-50 w-[260px] rounded-2xl border border-linha bg-superficie p-2 shadow-modal">
          <div className="px-3 pt-2 pb-3">
            <p className="truncate text-corpo font-medium text-tinta-1">{user.name}</p>
            <p className="truncate text-apoio text-tinta-3">{user.email}</p>
            <p className="mt-1 text-legenda text-tinta-3">{ROLE_LABEL[user.role]}</p>
          </div>
          <div className="border-t border-linha pt-1.5">
            <Link href="/configuracoes" onClick={close} className="flex items-center gap-2.5 rounded-xl px-3 py-2 pointer-coarse:min-h-11 text-corpo text-tinta-2 hover:bg-hover hover:text-tinta-1">
              <UserRound size={16} /> Dados profissionais
            </Link>
            <Link href="/configuracoes/seguranca" onClick={close} className="flex items-center gap-2.5 rounded-xl px-3 py-2 pointer-coarse:min-h-11 text-corpo text-tinta-2 hover:bg-hover hover:text-tinta-1">
              <Settings size={16} /> Senha e sessões
            </Link>
            <form action={logoutAction} data-sai-do-sistema>
              <button type="submit" className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 pointer-coarse:min-h-11 text-corpo text-erro hover:bg-erro-suave">
                <LogOut size={16} /> Sair
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
