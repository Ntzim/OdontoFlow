"use client";

import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { ActionState } from "@/lib/action";
import { Button } from "@/components/ui";
import { Dialog } from "@/components/dialog";
import { backGuard } from "@/lib/back-guard";

/** Rascunho no servidor: já guardado, a caminho ou nenhum. */
export type Kept = "yes" | "saving" | "no";
// Formulários com alterações não salvas: id → nome mostrado na pergunta e se há rascunho guardado.
const dirtyForms = new Map<string, { name: string; kept: Kept }>();
const flushers = new Set<() => void>();
/** Chamado antes de perguntar sobre a saída, para o rascunho ir para o servidor na hora. */
export function registerFlush(f: () => void) {
  flushers.add(f);
  return () => void flushers.delete(f);
}
let pending: { go: () => void } | null = null;
const listeners = new Set<() => void>();
let version = 0;
const emit = () => {
  version++;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Executa a saída agora ou, se houver algo não salvo, depois da confirmação. Para navegação feita por código. */
export function leaveSafely(go: () => void) {
  if (!dirtyForms.size) return go();
  flushers.forEach((f) => f());
  pending = { go };
  emit();
}

/** Marca o formulário como alterado até a ação responder com sucesso. Ligue `touch` no onChange do <form>. */
export function useUnsaved(name: string, state: ActionState, kept: Kept = "no") {
  const id = useId();
  const [dirty, setDirty] = useState(false);
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) setDirty(false);
  }
  useEffect(() => {
    if (!dirty) return;
    dirtyForms.set(id, { name, kept: "no" });
    emit();
    return () => {
      dirtyForms.delete(id);
      emit();
    };
  }, [dirty, id, name]);
  useEffect(() => {
    const entry = dirtyForms.get(id);
    if (!entry || entry.kept === kept) return;
    entry.kept = kept;
    emit();
  }, [dirty, id, name, kept]);
  return { dirty, touch: () => setDirty(true), clean: () => setDirty(false) };
}

type Nav = { currentEntry?: { index: number } | null };
const entryIndex = () => (window as unknown as { navigation?: Nav }).navigation?.currentEntry?.index;

/** Intercepta links, voltar do navegador, fechar a aba e sair do sistema enquanto houver algo não salvo. */
export function UnsavedGuard() {
  const router = useRouter();
  const request = useSyncExternalStore(subscribe, () => pending, () => null);
  useSyncExternalStore(subscribe, () => version, () => 0); // nomes e situação dos rascunhos mudam com a pergunta aberta
  const active = useSyncExternalStore(subscribe, () => dirtyForms.size > 0, () => false);

  useEffect(() => {
    if (!active) return;
    let bypass = false;
    let restoring = false;
    const index = entryIndex();

    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.origin !== location.origin) return;
      if (a.pathname === location.pathname && a.search === location.search) return; // só muda a âncora
      e.preventDefault();
      e.stopPropagation();
      const url = a.pathname + a.search + a.hash;
      leaveSafely(() => router.push(url));
    };
    // Sair do sistema é um formulário, não um link
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      if (bypass || !form.hasAttribute("data-sai-do-sistema")) return;
      e.preventDefault();
      e.stopPropagation();
      leaveSafely(() => {
        bypass = true;
        form.requestSubmit();
      });
    };
    const onPop = (e: PopStateEvent) => {
      if (bypass) return;
      e.stopImmediatePropagation(); // antes do roteador: a página continua a mesma
      if (restoring) {
        restoring = false;
        return;
      }
      const now = entryIndex();
      const delta = index !== undefined && now !== undefined ? index - now : 1;
      if (!delta) return;
      restoring = true;
      history.go(delta);
      leaveSafely(() => {
        bypass = true;
        history.go(-delta);
      });
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (bypass) return;
      flushers.forEach((f) => f());
      // Tudo guardado como rascunho: recarregar ou fechar não perde nada
      if ([...dirtyForms.values()].some((d) => d.kept !== "yes")) e.preventDefault();
    };
    window.addEventListener("click", onClick, true);
    window.addEventListener("submit", onSubmit, true);
    backGuard.handler = onPop;
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("submit", onSubmit, true);
      backGuard.handler = null;
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [active, router]);

  const stay = () => {
    pending = null;
    emit();
  };
  const forms = [...dirtyForms.values()];
  const list = (f: typeof forms) => <b className="font-medium text-tinta-1">{[...new Set(f.map((d) => d.name))].join(", ")}</b>;
  const lost = forms.filter((d) => d.kept === "no");
  const kept = forms.filter((d) => d.kept !== "no");
  return (
    <Dialog
      open={!!request}
      onClose={stay}
      title={lost.length || !kept.length ? "Sair sem salvar?" : "Sair e continuar depois?"}
      description={
        <>
          {lost.length > 0 && <p>O que você preencheu em {list(lost)} ainda não foi salvo e será perdido.</p>}
          {kept.length > 0 && <p className={lost.length ? "mt-2" : undefined}>{list(kept)}: {kept.some((d) => d.kept === "saving") ? "guardando o rascunho…" : "o rascunho fica guardado e volta quando você abrir esta tela de novo."} Ele ainda não faz parte do prontuário.</p>}
        </>
      }
    >
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button variant={lost.length ? "perigo" : "secundario"} onClick={() => { stay(); request?.go(); }}>{lost.length || !kept.length ? "Sair sem salvar" : "Sair e manter o rascunho"}</Button>
        <Button variant="primario" autoFocus onClick={stay}>Continuar editando</Button>
      </div>
    </Dialog>
  );
}
