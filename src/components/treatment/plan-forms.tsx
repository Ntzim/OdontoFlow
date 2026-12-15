"use client";

import { useState } from "react";
import { CheckCircle2, FileDown, Save } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { approvePlanAction, createPlanAction, issueQuoteAction, savePlanAction, setPlanStatusAction } from "@/server/actions/treatments";
import { formatMoney } from "@/lib/format";
import { PLAN_ACTION_LABEL, addMonthsIso, splitInstallments, type PlanStatus } from "@/lib/treatment";
import { Button, Field, cx } from "@/components/ui";
import { Input, Select, SubmitButton, Textarea } from "@/components/form";
import { FormFeedback } from "@/components/feedback";
import { PatientPicker } from "@/components/patient-picker";

export function NewPlanForm({ patient }: { patient: { id: string; name: string } | null }) {
  const [state, action] = useSafeAction(createPlanAction);
  return (
    <form action={action} className="space-y-4">
      <FormFeedback state={state} />
      <Field label="Paciente" required error={state.fieldErrors?.patientId}>
        <PatientPicker initial={patient} error={state.fieldErrors?.patientId} />
      </Field>
      <Field label="Nome do plano" htmlFor="title" required error={state.fieldErrors?.title} hint="Ex.: Reabilitação superior · Tratamento de cáries">
        <Input id="title" name="title" defaultValue={state.values?.title ?? ""} maxLength={120} error={state.fieldErrors?.title} />
      </Field>
      <SubmitButton pendingText="Criando…">Criar plano</SubmitButton>
    </form>
  );
}

export function PlanDetailsForm({ plan, editable }: { plan: { id: string; title: string; validUntil: string; paymentConditions: string; executionNotes: string; notes: string }; editable: boolean }) {
  const [state, action] = useSafeAction(savePlanAction);
  const v = state.values;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={plan.id} />
      <FormFeedback state={state} />
      {!editable && <input type="hidden" name="title" value={plan.title} />}
      <div className="grid gap-4 sm:grid-cols-6">
        {editable && (
          <>
            <Field label="Nome do plano" htmlFor="p-title" required className="sm:col-span-4" error={state.fieldErrors?.title}>
              <Input id="p-title" name="title" defaultValue={v?.title ?? plan.title} maxLength={120} error={state.fieldErrors?.title} />
            </Field>
            <Field label="Validade do orçamento" htmlFor="p-valid" className="sm:col-span-2" error={state.fieldErrors?.validUntil}>
              <Input id="p-valid" name="validUntil" type="date" defaultValue={v?.validUntil ?? plan.validUntil} />
            </Field>
            <Field label="Condições de pagamento" htmlFor="p-pay" className="sm:col-span-6" hint="Sai no orçamento. Ex.: entrada + 5x no cartão; 5% de desconto à vista.">
              <Textarea id="p-pay" name="paymentConditions" rows={2} defaultValue={v?.paymentConditions ?? plan.paymentConditions} maxLength={1000} />
            </Field>
          </>
        )}
        <Field label="Tempo de execução e informações adicionais" htmlFor="p-exec" className="sm:col-span-6" hint="Vai para o prontuário impresso, junto da opção escolhida.">
          <Textarea id="p-exec" name="executionNotes" rows={2} defaultValue={v?.executionNotes ?? plan.executionNotes} maxLength={2000} />
        </Field>
        <Field label="Anotações internas" htmlFor="p-notes" className="sm:col-span-6" hint="Não saem no orçamento.">
          <Textarea id="p-notes" name="notes" rows={2} defaultValue={v?.notes ?? plan.notes} maxLength={2000} />
        </Field>
      </div>
      <SubmitButton icon={Save} variant="secundario">Salvar dados do plano</SubmitButton>
    </form>
  );
}

export function PlanStatusActions({ id, next, hasReceivables }: { id: string; next: PlanStatus[]; hasReceivables: boolean }) {
  const [state, action] = useSafeAction(setPlanStatusAction);
  const [asking, setAsking] = useState<PlanStatus | null>(null);
  const simple = next.filter((s) => s !== "CANCELLED" && s !== "REJECTED");
  return (
    <div className="space-y-3">
      <FormFeedback state={state} />
      <div className="flex flex-wrap gap-2">
        {simple.map((s) => (
          <form key={s} action={action}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="status" value={s} />
            <SubmitButton variant={s === "DRAFT" ? "secundario" : "primario"} className="h-9 text-apoio">{PLAN_ACTION_LABEL[s]}</SubmitButton>
          </form>
        ))}
        {(["REJECTED", "CANCELLED"] as const).filter((s) => next.includes(s)).map((s) => (
          <Button key={s} size="sm" variant={s === "CANCELLED" ? "perigo" : "secundario"} className="h-9" onClick={() => setAsking(s)}>{PLAN_ACTION_LABEL[s]}</Button>
        ))}
      </div>
      {state.fieldErrors?.force && (
        <form action={action} className="flex flex-wrap items-center gap-3 rounded-2xl bg-aviso-suave/60 p-3 text-apoio">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value="COMPLETED" />
          <label className="inline-flex items-center gap-2"><input type="checkbox" name="force" required /> Concluir mesmo com procedimentos pendentes</label>
          <SubmitButton className="h-9 text-apoio">Confirmar conclusão</SubmitButton>
        </form>
      )}
      {asking && (
        <form action={action} className="space-y-3 rounded-2xl bg-erro-suave/40 p-3">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value={asking} />
          <Field label={asking === "CANCELLED" ? "Motivo do cancelamento" : "Motivo da recusa"} htmlFor="plan-reason" error={state.fieldErrors?.reason}>
            <Input id="plan-reason" name="reason" required minLength={3} maxLength={500} placeholder={asking === "CANCELLED" ? "Ex.: paciente mudou de cidade" : "Ex.: preferiu adiar por questões financeiras"} />
          </Field>
          {asking === "CANCELLED" && hasReceivables && (
            <label className="flex items-start gap-2 text-apoio text-tinta-2">
              <input type="checkbox" name="cancelReceivables" defaultChecked className="mt-0.5" />
              Cancelar também as parcelas deste plano que ainda não tiveram pagamento (as pagas continuam registradas)
            </label>
          )}
          <div className="flex gap-2">
            <SubmitButton variant="perigo" className="h-9 text-apoio">Confirmar</SubmitButton>
            <Button variant="fantasma" size="sm" className="h-9" onClick={() => setAsking(null)}>Voltar</Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function ApproveForm({ id, options, today }: { id: string; options: { id: string; number: number; title: string | null; total: number }[]; today: string }) {
  const [state, action] = useSafeAction(approvePlanAction);
  const v = state.values;
  const [optionId, setOptionId] = useState(v?.optionId ?? (options.length === 1 ? options[0].id : ""));
  const [generate, setGenerate] = useState(true);
  const [count, setCount] = useState(v?.installments ?? "1");
  const [entry, setEntry] = useState(v?.entry ?? "");
  const [first, setFirst] = useState(v?.firstDue ?? today);
  const chosen = options.find((o) => o.id === optionId);
  const n = Math.min(36, Math.max(1, Number(count) || 1));
  const e = Math.max(0, Number(entry.replace(",", ".")) || 0);
  const rest = chosen ? Math.max(0, chosen.total - e) : 0;
  const preview = chosen && generate && /^\d{4}-\d{2}-\d{2}$/.test(first)
    ? [
        ...(e > 0 ? [{ label: "Entrada", amount: Math.min(e, chosen.total), due: first }] : []),
        ...(rest > 0 ? splitInstallments(rest, n).map((a, i) => ({ label: `${i + 1}/${n}`, amount: a, due: addMonthsIso(first, e > 0 ? i + 1 : i) })) : []),
      ]
    : [];
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <FormFeedback state={state} />
      <fieldset>
        <legend className="mb-2 text-apoio font-medium text-tinta-2">Opção aprovada pelo paciente</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {options.map((o) => (
            <label key={o.id} className={cx("cursor-pointer rounded-2xl border p-3 text-corpo", optionId === o.id ? "border-acao bg-acao-suave" : "border-linha hover:border-linha-forte")}>
              <input type="radio" name="optionId" value={o.id} checked={optionId === o.id} onChange={() => setOptionId(o.id)} className="sr-only" />
              <span className="block font-medium">Opção {o.number}</span>
              {o.title && <span className="block text-apoio text-tinta-3">{o.title}</span>}
              <span className="num mt-1 block text-titulo">{formatMoney(o.total)}</span>
            </label>
          ))}
        </div>
        {state.fieldErrors?.optionId && <p className="mt-1 text-apoio text-erro">{state.fieldErrors.optionId}</p>}
      </fieldset>
      <label className="flex items-center gap-2 text-corpo">
        <input type="checkbox" name="generate" checked={generate} onChange={(ev) => setGenerate(ev.target.checked)} />
        Gerar as contas a receber no financeiro
      </label>
      {generate && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Entrada (R$)" htmlFor="ap-entry" error={state.fieldErrors?.entry} hint="Opcional; vence no 1º vencimento.">
            <Input id="ap-entry" name="entry" type="number" min={0} step="0.01" value={entry} onChange={(ev) => setEntry(ev.target.value)} />
          </Field>
          <Field label="Parcelas" htmlFor="ap-n" error={state.fieldErrors?.installments}>
            <Select id="ap-n" name="installments" value={count} onChange={(ev) => setCount(ev.target.value)}>
              {Array.from({ length: 24 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}x</option>)}
            </Select>
          </Field>
          <Field label="1º vencimento" htmlFor="ap-first" error={state.fieldErrors?.firstDue}>
            <Input id="ap-first" name="firstDue" type="date" value={first} onChange={(ev) => setFirst(ev.target.value)} />
          </Field>
        </div>
      )}
      {preview.length > 0 && (
        <ul className="grid gap-1 rounded-2xl bg-rebaixo px-4 py-3 text-apoio sm:grid-cols-2">
          {preview.map((p) => (
            <li key={p.label} className="flex justify-between gap-3">
              <span className="text-tinta-3">{p.label} · {p.due.split("-").reverse().join("/")}</span>
              <span className="num">{formatMoney(p.amount)}</span>
            </li>
          ))}
        </ul>
      )}
      <SubmitButton icon={CheckCircle2} pendingText="Aprovando…">Registrar aprovação</SubmitButton>
    </form>
  );
}

export function QuoteForm({ id, locations }: { id: string; locations: { id: string; name: string; isDefault: boolean }[] }) {
  const [state, action] = useSafeAction(issueQuoteAction);
  if (!locations.length) return <p className="text-apoio text-tinta-3">Cadastre um local de atendimento em Configurações › Locais para gerar o orçamento.</p>;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <FormFeedback state={state} />
      <Field label="Endereço do rodapé" htmlFor="q-loc" error={state.fieldErrors?.locationId}>
        <Select id="q-loc" name="locationId" defaultValue={(locations.find((l) => l.isDefault) ?? locations[0]).id}>
          {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </Select>
      </Field>
      <SubmitButton icon={FileDown} pendingText="Gerando PDF…" variant="secundario" className="w-full">Gerar orçamento em PDF</SubmitButton>
    </form>
  );
}
