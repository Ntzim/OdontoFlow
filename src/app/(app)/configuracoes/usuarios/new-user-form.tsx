"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { createUserAction } from "@/server/actions/settings";
import { Field, PanelHeader } from "@/components/ui";
import { Input, Select, SubmitButton } from "@/components/form";
import { FormFeedback } from "@/components/feedback";
import { ROLE_LABEL } from "@/lib/permissions";
import { UF } from "@/lib/validation";

export function NewUserForm() {
  const [state, action] = useSafeAction(createUserAction);
  const v = state.ok ? {} : state.values ?? {};
  const e = state.fieldErrors ?? {};
  // O campo é não controlado: depois de cada envio o React restaura o valor padrão dele, que é o que foi enviado.
  // A escolha feita na tela só vale até a próxima resposta do servidor.
  const [pick, setPick] = useState<{ after: typeof state; role: string } | null>(null);
  const shown = pick?.after === state ? pick.role : v.role ?? "RECEPTION";
  const clinical = shown === "DENTIST" || shown === "OWNER";
  return (
    <form action={action} className="space-y-4" noValidate>
      <PanelHeader icon={UserPlus} title="Novo usuário" />
      <FormFeedback state={state} />
      <Field label="Nome" htmlFor="u-name" error={e.name} required hint={clinical ? "Como deve sair nos documentos" : undefined}><Input id="u-name" name="name" defaultValue={v.name} error={e.name} /></Field>
      <Field label="E-mail" htmlFor="u-email" error={e.email} required><Input id="u-email" name="email" type="email" defaultValue={v.email} error={e.email} /></Field>
      <Field label="Função" htmlFor="u-role" error={e.role} required>
        <Select id="u-role" name="role" defaultValue={shown} onChange={(ev) => setPick({ after: state, role: ev.target.value })}>
          {(["DENTIST", "ASSISTANT", "RECEPTION", "OWNER"] as const).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </Select>
      </Field>
      {clinical && (
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
          <Field label="CRO" htmlFor="u-cro" error={e.cro} required={shown === "DENTIST"} hint={shown === "OWNER" ? "Se também atende" : "Vai nos documentos dela"}>
            <Input id="u-cro" name="cro" inputMode="numeric" defaultValue={v.cro} error={e.cro} />
          </Field>
          <Field label="UF" htmlFor="u-cro-uf" error={e.croUf}>
            <Select id="u-cro-uf" name="croUf" defaultValue={v.croUf ?? "SP"} error={e.croUf}>
              {UF.map((u) => <option key={u} value={u}>{u}</option>)}
            </Select>
          </Field>
        </div>
      )}
      <Field label="Senha inicial" htmlFor="u-password" error={e.password} required hint="10+ caracteres, letras e números">
        <Input id="u-password" name="password" type="password" autoComplete="new-password" error={e.password} />
      </Field>
      <div className="flex justify-end"><SubmitButton icon={UserPlus}>Criar usuário</SubmitButton></div>
    </form>
  );
}
