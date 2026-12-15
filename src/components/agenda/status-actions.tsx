"use client";

import { useState } from "react";
import { useSafeAction } from "@/components/safe-action";
import { setAppointmentStatusAction } from "@/server/actions/agenda";
import { actionLabel, type ApptStatus } from "@/lib/agenda";
import { Button } from "@/components/ui";
import { Input, SubmitButton } from "@/components/form";
import { FormFeedback } from "@/components/feedback";

export function StatusActions({ id, status, next }: { id: string; status: ApptStatus; next: ApptStatus[] }) {
  const [state, action] = useSafeAction(setAppointmentStatusAction);
  const [cancelling, setCancelling] = useState(false);
  return (
    <div className="space-y-3">
      <FormFeedback state={state} />
      <div className="flex flex-wrap gap-2">
        {next.filter((s) => s !== "CANCELLED").map((s, i) => (
          <form key={s} action={action}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="status" value={s} />
            <SubmitButton variant={i === 0 ? "primario" : "secundario"} pendingText="Salvando…" className="h-9 text-apoio">{actionLabel(status, s)}</SubmitButton>
          </form>
        ))}
        {next.includes("CANCELLED") && !cancelling && <Button variant="perigo" size="sm" className="h-9" onClick={() => setCancelling(true)}>Cancelar consulta</Button>}
      </div>
      {cancelling && (
        <form action={action} className="flex flex-wrap items-end gap-2 rounded-2xl bg-erro-suave/40 p-3">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value="CANCELLED" />
          <div className="min-w-56 flex-1">
            <label htmlFor="reason" className="mb-1 block text-apoio text-tinta-2">Motivo do cancelamento</label>
            <Input id="reason" name="reason" required minLength={3} maxLength={500} placeholder="Ex.: paciente pediu para remarcar" error={state.fieldErrors?.reason} />
          </div>
          <SubmitButton variant="perigo" pendingText="Cancelando…" className="h-10">Confirmar cancelamento</SubmitButton>
          <Button variant="fantasma" onClick={() => setCancelling(false)}>Voltar</Button>
        </form>
      )}
    </div>
  );
}

/** Um passo só, direto da lista do dia (chegou, iniciar). */
export function QuickStatus({ id, from, to, who, primary }: { id: string; from: ApptStatus; to: ApptStatus; who: string; primary?: boolean }) {
  const [state, action] = useSafeAction(setAppointmentStatusAction);
  const label = actionLabel(from, to);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={to} />
      <SubmitButton variant={primary ? "primario" : "secundario"} size={primary ? "md" : "sm"} pendingText="Salvando…" aria-label={`${label}: ${who}`}>{label}</SubmitButton>
      <FormFeedback state={state} />
    </form>
  );
}
