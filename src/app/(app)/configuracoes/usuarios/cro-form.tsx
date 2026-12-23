"use client";

import { useSafeAction } from "@/components/safe-action";
import { setUserCroAction } from "@/server/actions/settings";
import { Input, Select, SubmitButton } from "@/components/form";
import { UF } from "@/lib/validation";

/** Cadastrar o CRO de quem atende e ainda não tem: sem ele, a pessoa não emite documentos. */
export function CroForm({ id, name }: { id: string; name: string }) {
  const [state, action] = useSafeAction(setUserCroAction);
  const v = state.ok ? {} : state.values ?? {};
  const err = state.fieldErrors?.cro ?? state.fieldErrors?.croUf ?? state.error;
  return (
    <form action={action} className="mt-2 space-y-1" noValidate>
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-center gap-2">
        <Input name="cro" inputMode="numeric" placeholder="CRO" aria-label={`CRO de ${name}`} defaultValue={v.cro} error={state.fieldErrors?.cro} className="!w-28 !py-1.5 text-apoio" />
        <Select name="croUf" defaultValue={v.croUf ?? "SP"} aria-label={`UF do CRO de ${name}`} className="!w-auto !py-1.5 text-apoio">
          {UF.map((u) => <option key={u} value={u}>{u}</option>)}
        </Select>
        <SubmitButton variant="secundario" size="sm">Salvar CRO</SubmitButton>
      </div>
      {err && <p role="alert" className="text-legenda text-erro">{err}</p>}
    </form>
  );
}
