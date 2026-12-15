"use client";

import { Building2 } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { saveClinicNameAction } from "@/server/actions/settings";
import { Field, PanelHeader } from "@/components/ui";
import { Input, SubmitButton } from "@/components/form";
import { FormFeedback } from "@/components/feedback";

export function ClinicNameForm({ name }: { name: string }) {
  const [state, action] = useSafeAction(saveClinicNameAction);
  return (
    <form action={action} className="space-y-4">
      <PanelHeader icon={Building2} title="Consultório" subtitle="Nome usado no sistema e nos recibos." />
      <FormFeedback state={state} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field label="Nome do consultório" htmlFor="clinicName" error={state.fieldErrors?.clinicName} className="flex-1">
          <Input id="clinicName" name="clinicName" defaultValue={name} error={state.fieldErrors?.clinicName} />
        </Field>
        <SubmitButton variant="secundario">Salvar nome</SubmitButton>
      </div>
    </form>
  );
}
