"use client";

import { useEffect, useRef } from "react";
import type { ActionState } from "@/lib/action";
import { Alert } from "@/components/ui";
import { toast } from "@/components/toast";

// Um formulário que se refaz depois de salvar não pode anunciar o mesmo resultado duas vezes
const announced = new WeakSet<ActionState>();

/** Resultado de uma Server Action: sucesso vira aviso flutuante; erro fica no formulário e leva ao primeiro campo errado. */
export function FormFeedback({ state }: { state: ActionState }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.ok && state.message && !announced.has(state)) {
      announced.add(state);
      toast(state.message);
    }
    if (!state.error) return;
    const field = box.current?.closest("form")?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (field) {
      field.focus({ preventScroll: true });
      field.scrollIntoView({ block: "center" });
    } else box.current?.scrollIntoView({ block: "center" });
  }, [state]);
  return state.error ? <div ref={box}><Alert tone="erro">{state.error}{state.signIn && <a href="/login" target="_blank" className="mt-1 flex min-h-11 w-fit items-center font-medium underline">Entrar em outra aba</a>}</Alert></div> : null;
}
