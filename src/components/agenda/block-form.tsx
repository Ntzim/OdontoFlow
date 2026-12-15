"use client";

import { Lock } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { createBlockAction } from "@/server/actions/agenda";
import { Input, SubmitButton } from "@/components/form";
import { FormFeedback } from "@/components/feedback";

export function BlockForm({ day }: { day: string }) {
  const [state, action] = useSafeAction(createBlockAction);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-2.5">
      <FormFeedback state={state} />
      <div>
        <label htmlFor="b-day" className="mb-1 block text-apoio text-tinta-2">Dia</label>
        <Input id="b-day" type="date" name="day" defaultValue={v.day ?? day} required error={e.day} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="b-start" className="mb-1 block text-apoio text-tinta-2">Das</label>
          <Input id="b-start" type="time" name="start" step={300} defaultValue={v.start ?? "12:00"} required error={e.start} />
        </div>
        <div>
          <label htmlFor="b-end" className="mb-1 block text-apoio text-tinta-2">Até</label>
          <Input id="b-end" type="time" name="end" step={300} defaultValue={v.end ?? "13:00"} required error={e.end} />
          {e.end && <p className="mt-1 text-legenda text-erro">{e.end}</p>}
        </div>
      </div>
      <div>
        <label htmlFor="b-reason" className="mb-1 block text-apoio text-tinta-2">Motivo (opcional)</label>
        <Input id="b-reason" name="reason" defaultValue={v.reason} maxLength={200} placeholder="Ex.: curso, compromisso pessoal" />
      </div>
      <SubmitButton variant="secundario" icon={Lock} pendingText="Bloqueando…" className="w-full">Bloquear</SubmitButton>
    </form>
  );
}
