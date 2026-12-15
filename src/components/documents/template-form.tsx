"use client";

import { Save } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { saveTemplateAction } from "@/server/actions/documents";
import { DOC_KINDS, DOC_META, PLACEHOLDERS } from "@/lib/documents";
import { Field } from "@/components/ui";
import { Input, Select, SubmitButton, Textarea } from "@/components/form";
import { FormFeedback } from "@/components/feedback";
import { useUnsaved } from "@/components/unsaved";

export function TemplateForm({ template }: { template: { id?: string; type: string; name: string; body: string; isDefault: boolean } }) {
  const [state, action] = useSafeAction(saveTemplateAction);
  const { touch } = useUnsaved("Modelo de documento", state);
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};
  return (
    <form action={action} onChange={touch} className="space-y-4">
      {template.id && <input type="hidden" name="id" value={template.id} />}
      <FormFeedback state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo de documento" htmlFor="type" error={e.type} required>
          <Select id="type" name="type" defaultValue={v.type ?? template.type} error={e.type}>
            {DOC_KINDS.filter((k) => DOC_META[k].layout === "letterhead").map((k) => <option key={k} value={k}>{DOC_META[k].label}</option>)}
          </Select>
        </Field>
        <Field label="Nome do modelo" htmlFor="name" error={e.name} required>
          <Input id="name" name="name" defaultValue={v.name ?? template.name} maxLength={80} error={e.name} placeholder="Ex.: Atestado – período da tarde" />
        </Field>
      </div>
      <Field label="Texto" htmlFor="body" error={e.body} required hint="Use [colchetes] para o que muda a cada emissão: o sistema obriga a completar antes de emitir.">
        <Textarea id="body" name="body" rows={12} defaultValue={v.body ?? template.body} error={e.body} className="leading-relaxed" />
      </Field>
      <label className="flex items-center gap-2 text-corpo">
        <input type="checkbox" name="isDefault" defaultChecked={v.isDefault ? v.isDefault === "on" : template.isDefault} className="accent-[var(--acao)]" />
        Usar como padrão para este tipo de documento
      </label>
      <details className="text-apoio text-tinta-2">
        <summary className="cursor-pointer text-marca pointer-coarse:flex pointer-coarse:min-h-11 pointer-coarse:items-center">Marcadores que o sistema preenche</summary>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">
          {PLACEHOLDERS.map((p) => <li key={p.key}><code className="rounded bg-rebaixo px-1.5 py-0.5 text-legenda">{`{{${p.key}}}`}</code> {p.label}</li>)}
        </ul>
      </details>
      <div className="flex justify-end"><SubmitButton icon={Save}>Salvar modelo</SubmitButton></div>
    </form>
  );
}
