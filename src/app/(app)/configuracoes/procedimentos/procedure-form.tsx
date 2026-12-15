"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { saveProcedureAction } from "@/server/actions/settings";
import { Field, LinkButton, PanelHeader } from "@/components/ui";
import { Input, SubmitButton } from "@/components/form";
import { FormFeedback } from "@/components/feedback";

export type ProcedureRow = { id: string; name: string; category: string | null; code: string | null; defaultPrice: number; durationMin: number; active: boolean };

export function ProcedureForm({ procedure }: { procedure: ProcedureRow | null }) {
  const [state, action] = useSafeAction(saveProcedureAction);
  const router = useRouter();
  useEffect(() => {
    if (state.ok) router.replace("/configuracoes/procedimentos");
  }, [state, router]);
  const p = procedure;
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <PanelHeader title={p ? "Editar procedimento" : "Novo procedimento"} />
      <FormFeedback state={state} />
      {p && <input type="hidden" name="id" value={p.id} />}
      <Field label="Nome" htmlFor="name" error={e.name} required>
        <Input id="name" name="name" defaultValue={v.name ?? p?.name} error={e.name} />
      </Field>
      <div className="grid grid-cols-[1fr_110px] gap-3">
        <Field label="Categoria" htmlFor="category" error={e.category}>
          <Input id="category" name="category" defaultValue={v.category ?? p?.category ?? ""} placeholder="Ex.: Dentística" error={e.category} />
        </Field>
        <Field label="Código" htmlFor="code" error={e.code}>
          <Input id="code" name="code" defaultValue={v.code ?? p?.code ?? ""} error={e.code} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Valor padrão (R$)" htmlFor="defaultPrice" error={e.defaultPrice}>
          <Input id="defaultPrice" name="defaultPrice" inputMode="decimal" defaultValue={v.defaultPrice ?? (p ? p.defaultPrice.toFixed(2).replace(".", ",") : "")} placeholder="0,00" error={e.defaultPrice} />
        </Field>
        <Field label="Duração (min)" htmlFor="durationMin" error={e.durationMin} required>
          <Input id="durationMin" name="durationMin" type="number" min={5} step={5} defaultValue={v.durationMin ?? p?.durationMin ?? 60} error={e.durationMin} />
        </Field>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <LinkButton href="/configuracoes/procedimentos" variant="fantasma">Cancelar</LinkButton>
        <SubmitButton icon={Save}>Salvar</SubmitButton>
      </div>
    </form>
  );
}
