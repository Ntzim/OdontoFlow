"use client";

import { useState } from "react";
import { MessageSquarePlus, Save } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { logContactAction, saveMessageTemplateAction } from "@/server/actions/messages";
import { fillMessage } from "@/lib/agenda";
import { CHANNELS, MESSAGE_MARKERS } from "@/lib/messages";
import { Field } from "@/components/ui";
import { Input, Select, SubmitButton, Textarea } from "@/components/form";
import { FormFeedback } from "@/components/feedback";

const SAMPLE = Object.fromEntries(MESSAGE_MARKERS.map((m) => [m.key, m.sample]));

export function MessageTemplateForm({ t }: { t: { id: string; name: string; body: string; active: boolean } }) {
  const [state, action] = useSafeAction(saveMessageTemplateAction);
  const [body, setBody] = useState(t.body);
  const [active, setActive] = useState(t.active);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={t.id} />
      <FormFeedback state={state} />
      <Field label="Nome" htmlFor={`n-${t.id}`} error={e.name}><Input id={`n-${t.id}`} name="name" maxLength={80} defaultValue={state.values?.name ?? t.name} /></Field>
      <Field label="Mensagem" htmlFor={`b-${t.id}`} error={e.body}><Textarea id={`b-${t.id}`} name="body" rows={4} maxLength={1500} value={body} onChange={(ev) => setBody(ev.target.value)} error={e.body} /></Field>
      <div className="rounded-2xl bg-rebaixo px-4 py-3 text-apoio text-tinta-2"><span className="mb-1 block text-legenda text-tinta-3">Como o paciente vê (exemplo)</span><span className="whitespace-pre-line">{fillMessage(body, SAMPLE)}</span></div>
      <div className="flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-corpo"><input type="checkbox" name="active" checked={active} onChange={(ev) => setActive(ev.target.checked)} /> Em uso</label>
        <SubmitButton icon={Save} variant="secundario">Salvar</SubmitButton>
      </div>
    </form>
  );
}

export function ContactForm({ patientId }: { patientId: string }) {
  const [state, action] = useSafeAction(logContactAction);
  const v = state.ok ? {} : state.values ?? {};
  const e = state.ok ? {} : state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="patientId" value={patientId} />
      <FormFeedback state={state} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Canal" htmlFor="c-ch" error={e.channel}><Select id="c-ch" name="channel" defaultValue={v.channel ?? "PHONE"}>{CHANNELS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</Select></Field>
        <Field label="Quem procurou" htmlFor="c-dir"><Select id="c-dir" name="direction" defaultValue={v.direction ?? "OUT"}><option value="OUT">Consultório</option><option value="IN">Paciente</option></Select></Field>
      </div>
      <Field label="O que foi tratado" htmlFor="c-body" error={e.body}><Textarea id="c-body" name="body" rows={3} maxLength={2000} defaultValue={v.body} error={e.body} /></Field>
      <SubmitButton icon={MessageSquarePlus}>Registrar contato</SubmitButton>
    </form>
  );
}
