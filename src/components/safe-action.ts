"use client";

import { useActionState } from "react";
import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";
import { SESSION_OVER, formValues, initialState, type ActionState } from "@/lib/action";
import { checkConnection, connection } from "@/lib/connection";


// O React limpa o formulário quando a ação termina. Se o servidor não confirmou, o que foi digitado fica.
let lastSubmitted: HTMLFormElement | null = null;
const keep = new WeakSet<EventTarget>();
if (typeof window !== "undefined") {
  window.addEventListener("submit", (e) => void (lastSubmitted = e.target as HTMLFormElement), true);
  window.addEventListener("reset", (e) => {
    if (e.target && keep.delete(e.target)) e.preventDefault();
  }, true);
}

const sessionOver = (e: unknown) => (e as { digest?: string } | null)?.digest === SESSION_OVER;

/** Mensagem para quando a ação não teve resposta do servidor. Desvios do próprio Next (ir para outra tela) seguem adiante. */
export async function unconfirmed(e: unknown): Promise<string> {
  unstable_rethrow(e);
  if (sessionOver(e)) return "Sua sessão terminou por falta de uso e nada foi salvo. O que você preencheu continua aqui: entre de novo em outra aba, volte para esta e envie outra vez.";
  console.error(e);
  if (unstable_isUnrecognizedActionError(e)) return "Nada foi salvo: o sistema foi atualizado enquanto esta tela estava aberta. Copie o que escreveu, recarregue a página e envie de novo.";
  const up = await checkConnection();
  return up
    ? "O servidor não confirmou, então isto pode não ter sido salvo. O que você preencheu continua aqui. Confira se já aparece na lista antes de enviar de novo."
    : "Sem conexão com o servidor, então isto pode não ter sido salvo. O que você preencheu continua aqui. Quando a conexão voltar, confira se já aparece na lista antes de enviar de novo.";
}

/** Avisa quando a resposta demora, sem desistir dela. */
export async function watched<T>(work: Promise<T>): Promise<T> {
  const t = setTimeout(() => connection.slow(true), 10_000);
  try {
    return await work;
  } finally {
    clearTimeout(t);
    connection.slow(false);
  }
}

/** `useActionState` que não perde o formulário: sem resposta do servidor, devolve erro e mantém tudo na tela. `failure` troca a mensagem quando nada seria salvo. */
export function useSafeAction<S extends ActionState = ActionState>(action: (state: S, form: FormData) => Promise<S>, failure?: string) {
  return useActionState<S, FormData>(async (prev, form) => {
    const el = lastSubmitted;
    if (el) keep.delete(el);
    try {
      return await watched(action(prev, form));
    } catch (e) {
      const error = await unconfirmed(e).then((m) => failure ?? m);
      if (el) keep.add(el);
      return { error, values: formValues(form), signIn: sessionOver(e) } as Awaited<S>;
    }
  }, initialState as Awaited<S>);
}
