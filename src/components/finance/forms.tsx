"use client";

import { useState } from "react";
import { Ban, CheckCircle2, Plus, Save, Trash2, Undo2 } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import {
  cancelReceivableAction, createExpenseAction, createReceivableAction, deleteExpenseAction,
  payExpenseAction, registerPaymentAction, reversePaymentAction, updateReceivableAction,
} from "@/server/actions/finance";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from "@/lib/finance";
import { Button, Field } from "@/components/ui";
import { Input, Select, SubmitButton, Textarea } from "@/components/form";
import { FormFeedback } from "@/components/feedback";
import { PatientPicker } from "@/components/patient-picker";

const moneyFmt = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function MethodSelect({ id, defaultValue, error }: { id: string; defaultValue?: string; error?: string }) {
  return (
    <Select id={id} name="method" defaultValue={defaultValue ?? ""} error={error}>
      <option value="" disabled>Escolha…</option>
      {PAYMENT_METHODS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
    </Select>
  );
}

export function ReceivableForm({ patient, today }: { patient: { id: string; name: string } | null; today: string }) {
  const [state, action] = useSafeAction(createReceivableAction);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  const [now, setNow] = useState(v.receivedNow === "on");
  return (
    <form action={action} className="space-y-5">
      <FormFeedback state={state} />
      <Field label="Paciente" required error={e.patientId}>
        <PatientPicker initial={patient} error={e.patientId} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-6">
        <Field label="Descrição" htmlFor="description" required className="sm:col-span-6" error={e.description} hint="Ex.: Consulta de avaliação · Clareamento">
          <Input id="description" name="description" defaultValue={v.description} maxLength={200} error={e.description} />
        </Field>
        <Field label="Valor total (R$)" htmlFor="amount" required className="sm:col-span-2" error={e.amount}>
          <Input id="amount" name="amount" inputMode="decimal" placeholder="0,00" defaultValue={v.amount} error={e.amount} />
        </Field>
        <Field label={now ? "Data do recebimento" : "Vencimento (1ª parcela)"} htmlFor="dueDate" required className="sm:col-span-2" error={e.dueDate}>
          <Input id="dueDate" name="dueDate" type="date" defaultValue={v.dueDate ?? today} error={e.dueDate} />
        </Field>
        <Field label="Parcelas" htmlFor="installments" className="sm:col-span-2" error={e.installments} hint="Mensais, a partir do vencimento.">
          <Select id="installments" name="installments" defaultValue={v.installments ?? "1"} disabled={now}>
            {Array.from({ length: 24 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}x</option>)}
          </Select>
        </Field>
        <Field label="Observações" htmlFor="notes" className="sm:col-span-6">
          <Textarea id="notes" name="notes" rows={2} defaultValue={v.notes} maxLength={1000} />
        </Field>
      </div>
      <div className="rounded-2xl bg-rebaixo p-4">
        <label className="flex items-center gap-2 text-corpo">
          <input type="checkbox" name="receivedNow" checked={now} onChange={(ev) => setNow(ev.target.checked)} />
          Já recebido agora (registra o pagamento junto)
        </label>
        {now && (
          <div className="mt-3 max-w-xs">
            <Field label="Forma de pagamento" htmlFor="method" required error={e.method}>
              <MethodSelect id="method" defaultValue={v.method} error={e.method} />
            </Field>
          </div>
        )}
      </div>
      <SubmitButton icon={Plus} pendingText="Lançando…">{now ? "Lançar e registrar recebimento" : "Lançar conta a receber"}</SubmitButton>
    </form>
  );
}

export function PaymentForm({ receivableId, balance, today }: { receivableId: string; balance: number; today: string }) {
  const [state, action] = useSafeAction(registerPaymentAction);
  const e = state.ok ? {} : state.fieldErrors ?? {};
  const v = state.ok ? {} : state.values ?? {};
  return (
    <form action={action} className="space-y-3" key={state.ok ? String(balance) : "f"}>
      <input type="hidden" name="receivableId" value={receivableId} />
      <FormFeedback state={state} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Valor recebido (R$)" htmlFor="pay-amount" required error={e.amount}>
          <Input id="pay-amount" name="amount" inputMode="decimal" defaultValue={v.amount ?? moneyFmt(balance)} error={e.amount} />
        </Field>
        <Field label="Data" htmlFor="pay-date" required error={e.paidOn}>
          <Input id="pay-date" name="paidOn" type="date" max={today} defaultValue={v.paidOn ?? today} error={e.paidOn} />
        </Field>
        <Field label="Forma de pagamento" htmlFor="pay-method" required error={e.method}>
          <MethodSelect id="pay-method" defaultValue={v.method} error={e.method} />
        </Field>
        <Field label="Observação" htmlFor="pay-notes">
          <Input id="pay-notes" name="notes" defaultValue={v.notes} maxLength={500} placeholder="Ex.: 2x no cartão" />
        </Field>
      </div>
      <SubmitButton icon={CheckCircle2} pendingText="Registrando…" className="w-full">Registrar pagamento</SubmitButton>
    </form>
  );
}

function ReasonForm({ action, id, label, confirm, placeholder, icon, state }: {
  action: (f: FormData) => void; id: string; label: string; confirm: string; placeholder: string; icon: typeof Ban;
  state: { error?: string; fieldErrors?: Record<string, string>; ok?: boolean; message?: string };
}) {
  const [open, setOpen] = useState(false);
  if (!open || state.ok)
    return (
      <div className="space-y-2">
        <FormFeedback state={state} />
        {!state.ok && <Button size="sm" variant="fantasma" icon={icon} className="hover:text-erro" onClick={() => setOpen(true)}>{label}</Button>}
      </div>
    );
  return (
    <form action={action} className="space-y-2 rounded-2xl bg-erro-suave/40 p-3">
      <input type="hidden" name="id" value={id} />
      <FormFeedback state={state} />
      <Field label="Motivo" htmlFor={`reason-${id}`} error={state.fieldErrors?.reason}>
        <Input id={`reason-${id}`} name="reason" required minLength={5} maxLength={500} placeholder={placeholder} />
      </Field>
      <div className="flex gap-2">
        <SubmitButton variant="perigo" className="h-9 text-apoio">{confirm}</SubmitButton>
        <Button size="sm" variant="fantasma" className="h-9" onClick={() => setOpen(false)}>Voltar</Button>
      </div>
    </form>
  );
}

export function ReversePayment({ id }: { id: string }) {
  const [state, action] = useSafeAction(reversePaymentAction);
  return <ReasonForm action={action} state={state} id={id} label="Estornar" confirm="Confirmar estorno" placeholder="Ex.: lançado em duplicidade" icon={Undo2} />;
}

export function CancelReceivable({ id }: { id: string }) {
  const [state, action] = useSafeAction(cancelReceivableAction);
  return <ReasonForm action={action} state={state} id={id} label="Cancelar cobrança" confirm="Confirmar cancelamento" placeholder="Ex.: lançada por engano" icon={Ban} />;
}

export function DeleteExpense({ id }: { id: string }) {
  const [state, action] = useSafeAction(deleteExpenseAction);
  return <ReasonForm action={action} state={state} id={id} label="Excluir" confirm="Confirmar exclusão" placeholder="Ex.: lançada em duplicidade" icon={Trash2} />;
}

export function EditReceivable({ r }: { r: { id: string; description: string; amount: string; discount: string; dueDate: string; notes: string } }) {
  const [state, action] = useSafeAction(updateReceivableAction);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={r.id} />
      <FormFeedback state={state} />
      <div className="grid gap-3 sm:grid-cols-6">
        <Field label="Descrição" htmlFor="ed-desc" className="sm:col-span-6" error={e.description}>
          <Input id="ed-desc" name="description" defaultValue={v.description ?? r.description} maxLength={200} />
        </Field>
        <Field label="Valor (R$)" htmlFor="ed-amount" className="sm:col-span-3" error={e.amount}>
          <Input id="ed-amount" name="amount" inputMode="decimal" defaultValue={v.amount ?? r.amount} error={e.amount} />
        </Field>
        <Field label="Desconto (R$)" htmlFor="ed-disc" className="sm:col-span-3" error={e.discount}>
          <Input id="ed-disc" name="discount" inputMode="decimal" placeholder="0,00" defaultValue={v.discount ?? r.discount} error={e.discount} />
        </Field>
        <Field label="Vencimento" htmlFor="ed-due" className="sm:col-span-6" error={e.dueDate}>
          <Input id="ed-due" name="dueDate" type="date" defaultValue={v.dueDate ?? r.dueDate} />
        </Field>
        <Field label="Observações" htmlFor="ed-notes" className="sm:col-span-6">
          <Textarea id="ed-notes" name="notes" rows={2} defaultValue={v.notes ?? r.notes} maxLength={1000} />
        </Field>
      </div>
      <SubmitButton icon={Save} variant="secundario">Salvar alterações</SubmitButton>
    </form>
  );
}

export function ExpenseForm({ today }: { today: string }) {
  const [state, action] = useSafeAction(createExpenseAction);
  const v = state.ok ? {} : state.values ?? {};
  const e = state.ok ? {} : state.fieldErrors ?? {};
  const [paid, setPaid] = useState(v.paid === "on");
  return (
    // a key muda depois de salvar para limpar os campos
    <form action={action} className="space-y-4" key={state.ok ? state.message : "f"}>
      <FormFeedback state={state} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Categoria" htmlFor="ex-cat" required error={e.category}>
          <Select id="ex-cat" name="category" defaultValue={v.category ?? ""} error={e.category}>
            <option value="" disabled>Escolha…</option>
            {EXPENSE_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </Select>
        </Field>
        <Field label="Valor (R$)" htmlFor="ex-amount" required error={e.amount}>
          <Input id="ex-amount" name="amount" inputMode="decimal" placeholder="0,00" defaultValue={v.amount} error={e.amount} />
        </Field>
        <Field label="Descrição" htmlFor="ex-desc" required className="sm:col-span-2" error={e.description}>
          <Input id="ex-desc" name="description" defaultValue={v.description} maxLength={200} error={e.description} placeholder="Ex.: Resina composta A2" />
        </Field>
        <Field label="Fornecedor" htmlFor="ex-sup">
          <Input id="ex-sup" name="supplier" defaultValue={v.supplier} maxLength={120} />
        </Field>
        <Field label="Vencimento" htmlFor="ex-due" required error={e.dueDate}>
          <Input id="ex-due" name="dueDate" type="date" defaultValue={v.dueDate ?? today} error={e.dueDate} />
        </Field>
      </div>
      <div className="rounded-2xl bg-rebaixo p-3">
        <label className="flex items-center gap-2 text-corpo">
          <input type="checkbox" name="paid" checked={paid} onChange={(ev) => setPaid(ev.target.checked)} /> Já foi paga
        </label>
        {paid && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Forma" htmlFor="ex-method" required error={e.method}><MethodSelect id="ex-method" defaultValue={v.method} error={e.method} /></Field>
            <Field label="Pago em" htmlFor="ex-paid" required error={e.paidOn}><Input id="ex-paid" name="paidOn" type="date" max={today} defaultValue={v.paidOn ?? today} /></Field>
          </div>
        )}
      </div>
      <SubmitButton icon={Plus} pendingText="Lançando…" className="w-full">Lançar despesa</SubmitButton>
    </form>
  );
}

export function PayExpense({ id, today }: { id: string; today: string }) {
  const [state, action] = useSafeAction(payExpenseAction);
  const [open, setOpen] = useState(false);
  if (state.ok) return <FormFeedback state={state} />;
  if (!open) return <Button size="sm" variant="suave" icon={CheckCircle2} onClick={() => setOpen(true)}>Pagar</Button>;
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={id} />
      <div className="w-40"><label className="mb-1 block text-legenda text-tinta-3" htmlFor={`pm-${id}`}>Forma</label><MethodSelect id={`pm-${id}`} /></div>
      <div className="w-40"><label className="mb-1 block text-legenda text-tinta-3" htmlFor={`pd-${id}`}>Data</label><Input id={`pd-${id}`} name="paidOn" type="date" max={today} defaultValue={today} /></div>
      <SubmitButton className="h-10">Confirmar</SubmitButton>
      <Button variant="fantasma" onClick={() => setOpen(false)}>Voltar</Button>
      {state.error && <p className="w-full text-apoio text-erro">{state.error}</p>}
    </form>
  );
}
