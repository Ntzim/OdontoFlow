import type { ZodError } from "zod";

// Resposta padrão das Server Actions usadas em formulários (useActionState).
export type ActionState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Valores enviados, para o formulário não perder o que foi digitado quando há erro. */
  values?: Record<string, string>;
  redirectTo?: string;
  /** A sessão venceu: o formulário oferece entrar de novo sem sair da tela. */
  signIn?: boolean;
};

/** Marca do erro de sessão vencida; o Next repassa o `digest` ao navegador e esconde o resto. */
export const SESSION_OVER = "SESSAO_ENCERRADA";

export const initialState: ActionState = {};

export function zodFieldErrors(err: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

export function formValues(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of form.entries()) {
    if (typeof v === "string" && !k.startsWith("$") && k !== "password" && k !== "confirm") out[k] = v;
  }
  return out;
}

/** Lê os campos do formulário como objeto simples; strings vazias viram undefined. */
export function formObject(form: FormData) {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of form.entries()) {
    if (typeof v !== "string" || k.startsWith("$")) continue;
    const t = v.trim();
    out[k] = t === "" ? undefined : t;
  }
  return out;
}
