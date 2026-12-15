"use client";

import { useState } from "react";
import { Plus, Trash2, Smile, Save } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { saveOptionAction } from "@/server/actions/treatments";
import { formatMoney } from "@/lib/format";
import { optionTotals } from "@/lib/treatment";
import { Button, Field, cx } from "@/components/ui";
import { Input, Select, SubmitButton, Textarea } from "@/components/form";
import { FormFeedback } from "@/components/feedback";
import { useUnsaved } from "@/components/unsaved";

export type ProcedureOpt = { id: string; name: string; price: number };
export type PlannedTooth = { tooth: number; description: string; procedureId: string | null; price: number };
export type EditorItem = { procedureId: string | null; description: string; teeth: string | null; quantity: number; unitPrice: number; discount: number };
export type EditorOption = {
  number: number;
  title: string | null;
  description: string | null;
  risks: string | null;
  alternatives: string | null;
  sessions: number | null;
  estimatedDuration: string | null;
  discount: number;
  notes: string | null;
  items: EditorItem[];
};

type Row = { key: number; procedureId: string; description: string; teeth: string; quantity: string; unitPrice: string; discount: string };

let seq = 0;
const toRow = (i: EditorItem): Row => ({
  key: ++seq,
  procedureId: i.procedureId ?? "",
  description: i.description,
  teeth: i.teeth ?? "",
  quantity: String(i.quantity),
  unitPrice: i.unitPrice ? i.unitPrice.toFixed(2) : "",
  discount: i.discount ? i.discount.toFixed(2) : "",
});
const num = (v: string) => {
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

export function OptionEditor({ planId, option, procedures, planned }: { planId: string; option: EditorOption; procedures: ProcedureOpt[]; planned: PlannedTooth[] }) {
  const [state, action] = useSafeAction(saveOptionAction);
  const { dirty, touch } = useUnsaved(`Opção ${option.number} do orçamento`, state);
  const [rows, setRows] = useState<Row[]>(() => option.items.map(toRow));
  const [discount, setDiscount] = useState(option.discount ? option.discount.toFixed(2) : "");
  const [imported, setImported] = useState<string | null>(null);
  const v = state.values;
  const p = `op${option.number}-`;

  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const pickProcedure = (key: number, id: string) => {
    const proc = procedures.find((x) => x.id === id);
    update(key, proc ? { procedureId: id, description: proc.name, unitPrice: proc.price ? proc.price.toFixed(2) : "" } : { procedureId: "" });
  };
  const addRow = () => {
    touch();
    setRows((rs) => [...rs, { key: ++seq, procedureId: "", description: "", teeth: "", quantity: "1", unitPrice: "", discount: "" }]);
  };

  const importPlanned = () => {
    touch();
    const have = new Set(rows.map((r) => `${r.teeth.trim()}|${r.description.trim().toLowerCase()}`));
    const fresh = planned.filter((t) => !have.has(`${t.tooth}|${t.description.toLowerCase()}`));
    setRows((rs) => [
      ...rs.filter((r) => r.description.trim() || r.procedureId),
      ...fresh.map((t) => toRow({ procedureId: t.procedureId, description: t.description, teeth: String(t.tooth), quantity: 1, unitPrice: t.price, discount: 0 })),
    ]);
    setImported(fresh.length ? `${fresh.length} ${fresh.length === 1 ? "item trazido" : "itens trazidos"} do odontograma. Confira os valores e salve.` : "Os dentes marcados como “a realizar” já estão nesta opção.");
  };

  const items: EditorItem[] = rows
    .filter((r) => r.description.trim() || r.procedureId)
    .map((r) => ({
      procedureId: r.procedureId || null,
      description: r.description.trim(),
      teeth: r.teeth.trim() || null,
      quantity: Math.max(1, Math.round(num(r.quantity))),
      unitPrice: Math.round(num(r.unitPrice) * 100) / 100,
      discount: Math.round(num(r.discount) * 100) / 100,
    }));
  const totals = optionTotals({ discount: num(discount), items });

  return (
    <form action={action} onChange={touch} className="space-y-5">
      <input type="hidden" name="planId" value={planId} />
      <input type="hidden" name="number" value={option.number} />
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      <FormFeedback state={state} />

      <div className="grid gap-4 sm:grid-cols-6">
        <Field label="Nome da opção" htmlFor={`${p}title`} className="sm:col-span-4" hint="Ex.: Restaurações em resina · Coroas cerâmicas">
          <Input id={`${p}title`} name="title" defaultValue={v?.title ?? option.title ?? ""} maxLength={120} />
        </Field>
        <Field label="Sessões previstas" htmlFor={`${p}sessions`} className="sm:col-span-2" error={state.fieldErrors?.sessions}>
          <Input id={`${p}sessions`} name="sessions" inputMode="numeric" defaultValue={v?.sessions ?? option.sessions ?? ""} maxLength={3} />
        </Field>
        <Field label="Descrição e propósito" htmlFor={`${p}description`} className="sm:col-span-6">
          <Textarea id={`${p}description`} name="description" rows={2} defaultValue={v?.description ?? option.description ?? ""} maxLength={2000} />
        </Field>
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-apoio font-medium text-tinta-2">Procedimentos</h4>
          {planned.length > 0 && (
            <Button size="sm" variant="suave" icon={Smile} onClick={importPlanned}>Trazer do odontograma ({planned.length})</Button>
          )}
        </div>
        {imported && <p className="mb-2 text-apoio text-info" role="status">{imported}</p>}
        <ol className="space-y-2">
          {rows.map((r, i) => {
            const line = Math.max(0, Math.round(num(r.quantity)) || 0) * num(r.unitPrice) - num(r.discount);
            const lbl = "mb-1 block text-legenda text-tinta-3";
            return (
              <li key={r.key} className="rounded-2xl border border-linha p-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="min-w-0"><span className={lbl}>Do catálogo</span>
                    <Select aria-label={`Procedimento da linha ${i + 1}`} value={r.procedureId} onChange={(e) => pickProcedure(r.key, e.target.value)}>
                      <option value="">Escolher…</option>
                      {procedures.map((x) => <option key={x.id} value={x.id}>{x.name}{x.price ? ` · ${formatMoney(x.price)}` : ""}</option>)}
                    </Select>
                  </label>
                  <label className="min-w-0"><span className={lbl}>Descrição no orçamento</span>
                    <Input aria-label={`Descrição da linha ${i + 1}`} value={r.description} onChange={(e) => update(r.key, { description: e.target.value })} maxLength={200} />
                  </label>
                </div>
                <div className="mt-2 grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_72px_1fr_1fr_auto_auto]">
                  <label className="min-w-0"><span className={lbl}>Dentes</span>
                    <Input aria-label={`Dentes da linha ${i + 1}`} value={r.teeth} onChange={(e) => update(r.key, { teeth: e.target.value })} placeholder="16, 17" maxLength={60} />
                  </label>
                  <label className="min-w-0"><span className={lbl}>Qtd.</span>
                    <Input aria-label={`Quantidade da linha ${i + 1}`} type="number" min={1} max={99} value={r.quantity} onChange={(e) => update(r.key, { quantity: e.target.value })} />
                  </label>
                  <label className="min-w-0"><span className={lbl}>Unitário (R$)</span>
                    <Input aria-label={`Valor unitário da linha ${i + 1}`} type="number" min={0} step="0.01" value={r.unitPrice} onChange={(e) => update(r.key, { unitPrice: e.target.value })} />
                  </label>
                  <label className="min-w-0"><span className={lbl}>Desconto (R$)</span>
                    <Input aria-label={`Desconto da linha ${i + 1}`} type="number" min={0} step="0.01" value={r.discount} onChange={(e) => update(r.key, { discount: e.target.value })} />
                  </label>
                  <div className={cx("num flex h-10 min-w-24 items-center justify-end text-corpo", line < 0 ? "text-erro" : "text-tinta-1")} aria-label={`Total da linha ${i + 1}`}>{formatMoney(line)}</div>
                  <button type="button" onClick={() => { touch(); setRows((rs) => rs.filter((x) => x.key !== r.key)); }} className="inline-flex h-10 w-10 pointer-coarse:size-11 items-center justify-center justify-self-end rounded-full text-tinta-3 hover:bg-erro-suave hover:text-erro" aria-label={`Remover linha ${i + 1}`}>
                    <Trash2 size={15} aria-hidden />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
        {rows.length === 0 && <p className="rounded-2xl bg-rebaixo px-4 py-3 text-apoio text-tinta-3">Nenhum procedimento ainda. Adicione do catálogo ou traga do odontograma.</p>}
        <Button size="sm" variant="fantasma" icon={Plus} onClick={addRow} className="mt-2">Adicionar procedimento</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-6">
        <Field label="Riscos" htmlFor={`${p}risks`} className="sm:col-span-3">
          <Textarea id={`${p}risks`} name="risks" rows={2} defaultValue={v?.risks ?? option.risks ?? ""} maxLength={2000} />
        </Field>
        <Field label="Alternativas" htmlFor={`${p}alternatives`} className="sm:col-span-3">
          <Textarea id={`${p}alternatives`} name="alternatives" rows={2} defaultValue={v?.alternatives ?? option.alternatives ?? ""} maxLength={2000} />
        </Field>
        <Field label="Tempo estimado" htmlFor={`${p}estimatedDuration`} className="sm:col-span-3" hint="Ex.: 2 meses">
          <Input id={`${p}estimatedDuration`} name="estimatedDuration" defaultValue={v?.estimatedDuration ?? option.estimatedDuration ?? ""} maxLength={120} />
        </Field>
        <Field label="Desconto na opção (R$)" htmlFor={`${p}discount`} className="sm:col-span-3" error={state.fieldErrors?.discount}>
          <Input id={`${p}discount`} name="discount" type="number" min={0} step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} />
        </Field>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl bg-rebaixo px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <dl className="flex flex-wrap gap-x-5 gap-y-1 text-apoio text-tinta-3">
          <div><dt className="inline">Subtotal </dt><dd className="num inline text-tinta-2">{formatMoney(totals.gross)}</dd></div>
          {totals.itemDiscounts + totals.discount > 0 && (
            <div><dt className="inline">Descontos </dt><dd className="num inline text-tinta-2">−{formatMoney(totals.itemDiscounts + totals.discount)}</dd></div>
          )}
          <div><dt className="inline">Total </dt><dd className={cx("num inline text-titulo font-medium", totals.total < 0 ? "text-erro" : "text-tinta-1")}>{formatMoney(totals.total)}</dd></div>
        </dl>
        {dirty && <span className="text-apoio font-medium text-aviso sm:ml-auto">Alterações não salvas</span>}
        <SubmitButton icon={Save} pendingText="Salvando…">Salvar opção {option.number}</SubmitButton>
      </div>
    </form>
  );
}
