"use client";

import { useState } from "react";
import { Ban } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { voidDocumentAction } from "@/server/actions/documents";
import { Button } from "@/components/ui";
import { SubmitButton, Textarea } from "@/components/form";
import { FormFeedback } from "@/components/feedback";

export function VoidForm({ id }: { id: string }) {
  const [state, action] = useSafeAction(voidDocumentAction);
  const [open, setOpen] = useState(false);
  if (!open && !state.error) {
    return <Button variant="perigo" size="sm" icon={Ban} onClick={() => setOpen(true)}>Anular documento</Button>;
  }
  return (
    <form action={action} className="space-y-2 rounded-2xl border border-erro/30 bg-erro-suave/40 p-3">
      <input type="hidden" name="id" value={id} />
      <FormFeedback state={state} />
      <label htmlFor="reason" className="block text-apoio font-medium text-tinta-1">Motivo da anulação</label>
      <Textarea id="reason" name="reason" rows={2} required minLength={5} maxLength={500} defaultValue={state.values?.reason} error={state.fieldErrors?.reason} placeholder="Ex.: data do afastamento errada; emitido outro no lugar" />
      {state.fieldErrors?.reason && <p className="text-apoio text-erro">{state.fieldErrors.reason}</p>}
      <p className="text-legenda text-tinta-3">O PDF original não é apagado: fica guardado com a marca de anulado e o motivo vai para a auditoria.</p>
      <div className="flex gap-2">
        <SubmitButton variant="perigo" icon={Ban} pendingText="Anulando…">Confirmar anulação</SubmitButton>
        <Button variant="fantasma" onClick={() => setOpen(false)}>Cancelar</Button>
      </div>
    </form>
  );
}
