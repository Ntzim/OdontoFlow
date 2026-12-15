"use client";

import { Save, ShieldPlus } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { saveNotesAction, addConsentAction } from "@/server/actions/patients";
import { Field } from "@/components/ui";
import { Input, Select, SubmitButton, Textarea } from "@/components/form";
import { FormFeedback } from "@/components/feedback";

export function NotesForm({ id, notes, nextReviewAt, canWrite }: { id: string; notes: string; nextReviewAt: string; canWrite: boolean }) {
  const [state, action] = useSafeAction(saveNotesAction);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <FormFeedback state={state} />
      <Field label="Observações" htmlFor="notes"><Textarea id="notes" name="notes" rows={8} defaultValue={notes} disabled={!canWrite} /></Field>
      <Field label="Revisão / retorno em" htmlFor="nextReviewAt" hint="Gera alerta de retorno"><Input id="nextReviewAt" name="nextReviewAt" type="date" defaultValue={nextReviewAt} disabled={!canWrite} /></Field>
      {canWrite && <div className="flex justify-end"><SubmitButton icon={Save}>Salvar</SubmitButton></div>}
    </form>
  );
}

const PURPOSES = [
  { purpose: "Uso de imagem e voz em materiais de divulgação", basis: "Consentimento do titular (LGPD, art. 7º, I)" },
  { purpose: "Envio de lembretes e mensagens por WhatsApp", basis: "Consentimento do titular (LGPD, art. 7º, I)" },
  { purpose: "Uso de imagens clínicas para fins acadêmicos, sem identificação", basis: "Consentimento do titular (LGPD, art. 11, I)" },
];

export function ConsentForm({ patientId }: { patientId: string }) {
  const [state, action] = useSafeAction(addConsentAction);
  return (
    <details className="rounded-2xl border border-linha px-4 py-2">
      <summary className="flex cursor-pointer items-center gap-2 py-1 pointer-coarse:min-h-11 text-corpo text-tinta-2"><ShieldPlus size={15} aria-hidden /> Registrar novo consentimento</summary>
      <form action={action} className="space-y-3 pt-3 pb-2">
        <input type="hidden" name="patientId" value={patientId} />
        <FormFeedback state={state} />
        <Field label="Finalidade" htmlFor="purpose" error={state.fieldErrors?.purpose}>
          <Input id="purpose" name="purpose" list="finalidades" error={state.fieldErrors?.purpose} />
          <datalist id="finalidades">{PURPOSES.map((p) => <option key={p.purpose} value={p.purpose} />)}</datalist>
        </Field>
        <Field label="Base legal" htmlFor="legalBasis" error={state.fieldErrors?.legalBasis}>
          <Select id="legalBasis" name="legalBasis" defaultValue="Consentimento do titular (LGPD, art. 7º, I)">
            <option>Consentimento do titular (LGPD, art. 7º, I)</option>
            <option>Consentimento do titular (LGPD, art. 11, I)</option>
            <option>Tutela da saúde (LGPD, art. 11, II, f)</option>
            <option>Cumprimento de obrigação legal (LGPD, art. 7º, II)</option>
            <option>Execução de contrato (LGPD, art. 7º, V)</option>
          </Select>
        </Field>
        <Field label="Observação" htmlFor="c-notes"><Input id="c-notes" name="notes" placeholder="Ex.: termo assinado em papel, arquivado" /></Field>
        <div className="flex justify-end"><SubmitButton icon={ShieldPlus}>Registrar</SubmitButton></div>
      </form>
    </details>
  );
}
