"use client";

import { LogIn } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { loginAction } from "@/server/actions/auth";
import { Alert, Field } from "@/components/ui";
import { Input, SubmitButton } from "@/components/form";

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useSafeAction(loginAction, "Não deu para falar com o servidor. Confira a conexão e tente de novo.");
  const v = state.values ?? {};
  return (
    <form action={action} className="mt-8 space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.error && <Alert tone="erro">{state.error}</Alert>}
      <Field label="E-mail" htmlFor="email" error={state.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="username" defaultValue={v.email} required autoFocus error={state.fieldErrors?.email} />
      </Field>
      <Field label="Senha" htmlFor="password" error={state.fieldErrors?.password}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required error={state.fieldErrors?.password} />
      </Field>
      <SubmitButton icon={LogIn} pendingText="Entrando…" className="w-full">Entrar</SubmitButton>
    </form>
  );
}
