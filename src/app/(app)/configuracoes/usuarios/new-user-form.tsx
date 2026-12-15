"use client";

import { UserPlus } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { createUserAction } from "@/server/actions/settings";
import { Field, PanelHeader } from "@/components/ui";
import { Input, Select, SubmitButton } from "@/components/form";
import { FormFeedback } from "@/components/feedback";
import { ROLE_LABEL } from "@/lib/permissions";

export function NewUserForm() {
  const [state, action] = useSafeAction(createUserAction);
  const v = state.ok ? {} : state.values ?? {};
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <PanelHeader icon={UserPlus} title="Novo usuário" />
      <FormFeedback state={state} />
      <Field label="Nome" htmlFor="u-name" error={e.name} required><Input id="u-name" name="name" defaultValue={v.name} error={e.name} /></Field>
      <Field label="E-mail" htmlFor="u-email" error={e.email} required><Input id="u-email" name="email" type="email" defaultValue={v.email} error={e.email} /></Field>
      <Field label="Função" htmlFor="u-role" error={e.role} required>
        <Select id="u-role" name="role" defaultValue={v.role ?? "RECEPTION"}>
          {(["DENTIST", "ASSISTANT", "RECEPTION", "OWNER"] as const).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </Select>
      </Field>
      <Field label="Senha inicial" htmlFor="u-password" error={e.password} required hint="10+ caracteres, letras e números">
        <Input id="u-password" name="password" type="password" autoComplete="new-password" error={e.password} />
      </Field>
      <div className="flex justify-end"><SubmitButton icon={UserPlus}>Criar usuário</SubmitButton></div>
    </form>
  );
}
