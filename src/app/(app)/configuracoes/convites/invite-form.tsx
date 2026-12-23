"use client";

import { useState } from "react";
import { Check, Copy, Send } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { createInviteAction, type InviteState } from "@/server/actions/platform";
import { Alert, Button, Field, PanelHeader } from "@/components/ui";
import { Input, SubmitButton } from "@/components/form";
import { FormFeedback } from "@/components/feedback";
import { INVITE_DAYS } from "@/lib/terms";

export function InviteForm() {
  const [state, action] = useSafeAction<InviteState>(createInviteAction);
  const [copied, setCopied] = useState<string | null>(null);
  const v = state.ok ? {} : state.values ?? {};
  const e = state.fieldErrors ?? {};
  const copy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(link);
    } catch {
      setCopied(null);
    }
  };
  return (
    <form action={action} className="space-y-4" noValidate>
      <PanelHeader icon={Send} title="Novo convite" />
      {!state.link && <FormFeedback state={state} />}
      {state.link && (
        <Alert tone="ok">
          <span className="block">Convite criado. Copie o endereço agora: por segurança, ele não aparece de novo.</span>
          <span className="mt-2 block break-all rounded-xl bg-superficie px-3 py-2 font-mono text-legenda text-tinta-1">{state.link}</span>
          <Button size="sm" className="mt-2" icon={copied === state.link ? Check : Copy} onClick={() => copy(state.link!)}>
            {copied === state.link ? "Copiado" : "Copiar endereço"}
          </Button>
        </Alert>
      )}
      <Field label="Para quem" htmlFor="i-note" error={e.note} required hint="Ex.: Dra. Beatriz, colega da pós">
        <Input id="i-note" name="note" maxLength={120} defaultValue={v.note} error={e.note} />
      </Field>
      <p className="text-apoio text-tinta-3">O endereço vale por {INVITE_DAYS} dias e abre um único consultório, com pacientes, agenda e financeiro separados dos seus. Envie você mesma, por WhatsApp ou e-mail.</p>
      <div className="flex justify-end"><SubmitButton icon={Send} pendingText="Gerando…">Gerar convite</SubmitButton></div>
    </form>
  );
}
