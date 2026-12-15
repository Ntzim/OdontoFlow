"use client";

import { ArrowRight } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { setupAction } from "@/server/actions/auth";
import { Alert, Field } from "@/components/ui";
import { Input, Select, SubmitButton } from "@/components/form";
import { UF } from "@/lib/validation";

export function SetupForm({ code }: { code: string }) {
  const [state, action] = useSafeAction(setupAction);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="mt-8 space-y-4" noValidate>
      <input type="hidden" name="codigo" value={code} />
      {state.error && <Alert tone="erro">{state.error}</Alert>}
      <Field label="Nome do consultório" htmlFor="clinicName" error={e.clinicName} hint="Ex.: Ana Laura Perini Odontologia">
        <Input id="clinicName" name="clinicName" defaultValue={v.clinicName} error={e.clinicName} autoFocus />
      </Field>
      <Field label="Seu nome completo" htmlFor="fullName" error={e.fullName}>
        <Input id="fullName" name="fullName" defaultValue={v.fullName} autoComplete="name" error={e.fullName} />
      </Field>
      <Field label="Como quer ser chamada" htmlFor="displayName" error={e.displayName} hint="Aparece no menu e nos documentos. Ex.: Dra. Ana Laura Perini">
        <Input id="displayName" name="displayName" defaultValue={v.displayName} error={e.displayName} />
      </Field>
      <div className="grid grid-cols-[1fr_110px] gap-3">
        <Field label="CRO" htmlFor="cro" error={e.cro}>
          <Input id="cro" name="cro" inputMode="numeric" defaultValue={v.cro} error={e.cro} />
        </Field>
        <Field label="UF" htmlFor="croUf" error={e.croUf}>
          <Select id="croUf" name="croUf" defaultValue={v.croUf ?? "SP"} error={e.croUf}>
            {UF.map((uf) => <option key={uf}>{uf}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="E-mail de acesso" htmlFor="email" error={e.email}>
        <Input id="email" name="email" type="email" autoComplete="username" defaultValue={v.email} error={e.email} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Senha" htmlFor="password" error={e.password} hint="10+ caracteres, letras e números">
          <Input id="password" name="password" type="password" autoComplete="new-password" error={e.password} />
        </Field>
        <Field label="Repita a senha" htmlFor="confirm" error={e.confirm}>
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" error={e.confirm} />
        </Field>
      </div>
      <label className="flex items-start gap-2.5 rounded-2xl bg-rebaixo px-4 py-3 text-corpo text-tinta-2">
        <input type="checkbox" name="seedProcedures" value="1" defaultChecked className="mt-0.5 accent-[var(--acao)]" />
        <span>Começar com uma lista de procedimentos comuns (sem valores, você define os preços).</span>
      </label>
      <SubmitButton icon={ArrowRight} pendingText="Criando sua conta…" className="w-full">Criar conta</SubmitButton>
    </form>
  );
}
