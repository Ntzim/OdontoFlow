"use client";

import { KeyRound } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { changePasswordAction } from "@/server/actions/settings";
import { Field, PanelHeader } from "@/components/ui";
import { Input, SubmitButton } from "@/components/form";
import { FormFeedback } from "@/components/feedback";

export function PasswordForm() {
  const [state, action] = useSafeAction(changePasswordAction);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <PanelHeader icon={KeyRound} title="Trocar senha" />
      <FormFeedback state={state} />
      <Field label="Senha atual" htmlFor="current" error={e.current}><Input id="current" name="current" type="password" autoComplete="current-password" error={e.current} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nova senha" htmlFor="password" error={e.password} hint="10+ caracteres, letras e números"><Input id="password" name="password" type="password" autoComplete="new-password" error={e.password} /></Field>
        <Field label="Repita a nova senha" htmlFor="confirm" error={e.confirm}><Input id="confirm" name="confirm" type="password" autoComplete="new-password" error={e.confirm} /></Field>
      </div>
      <div className="flex justify-end"><SubmitButton icon={KeyRound}>Trocar senha</SubmitButton></div>
    </form>
  );
}
