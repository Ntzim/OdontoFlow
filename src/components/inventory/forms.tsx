"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { moveStockAction, saveProductAction } from "@/server/actions/inventory";
import { OUT_REASONS, UNITS } from "@/lib/inventory";
import { Field, cx } from "@/components/ui";
import { Input, Select, SubmitButton } from "@/components/form";
import { FormFeedback } from "@/components/feedback";

type ProductValues = { id: string; name: string; category: string; supplier: string; unit: string; cost: string; minStock: string; active: boolean };

export function ProductForm({ product, categories }: { product?: ProductValues; categories: string[] }) {
  const [state, action] = useSafeAction(saveProductAction);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      {product && <input type="hidden" name="id" value={product.id} />}
      <FormFeedback state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome" htmlFor="pr-name" required className="sm:col-span-2" error={e.name}>
          <Input id="pr-name" name="name" maxLength={150} defaultValue={v.name ?? product?.name} error={e.name} />
        </Field>
        <Field label="Categoria" htmlFor="pr-cat">
          <Input id="pr-cat" name="category" list="pr-cats" maxLength={80} defaultValue={v.category ?? product?.category} />
          <datalist id="pr-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label="Fornecedor" htmlFor="pr-sup">
          <Input id="pr-sup" name="supplier" maxLength={120} defaultValue={v.supplier ?? product?.supplier} />
        </Field>
        <Field label="Unidade" htmlFor="pr-unit" required error={e.unit}>
          <Select id="pr-unit" name="unit" defaultValue={v.unit ?? product?.unit ?? "un"}>{UNITS.map((u) => <option key={u}>{u}</option>)}</Select>
        </Field>
        <Field label="Estoque mínimo" htmlFor="pr-min" hint="Avisa ao chegar neste saldo. 0 = sem aviso." error={e.minStock}>
          <Input id="pr-min" name="minStock" inputMode="decimal" defaultValue={v.minStock ?? product?.minStock ?? "0"} error={e.minStock} />
        </Field>
        <Field label="Custo unitário (R$)" htmlFor="pr-cost" className="sm:col-span-2" error={e.cost} hint="Atualizado pela última entrada com custo.">
          <Input id="pr-cost" name="cost" inputMode="decimal" placeholder="0,00" defaultValue={v.cost ?? product?.cost} error={e.cost} />
        </Field>
      </div>
      {product && <label className="flex items-center gap-2 text-corpo"><input type="checkbox" name="active" defaultChecked={product.active} /> Produto em uso</label>}
      <SubmitButton icon={Save} variant={product ? "secundario" : "primario"}>{product ? "Salvar produto" : "Cadastrar produto"}</SubmitButton>
    </form>
  );
}

const TYPES = [["IN", "Entrada"], ["OUT", "Saída"], ["ADJUSTMENT", "Contagem"]] as const;

export function MoveForm({ productId, unit, lots, evolutions }: { productId: string; unit: string; lots: { id: string; label: string }[]; evolutions: { id: string; label: string }[] }) {
  const [state, action] = useSafeAction(moveStockAction);
  const [type, setType] = useState<"IN" | "OUT" | "ADJUSTMENT">("IN");
  const v = state.ok ? {} : state.values ?? {};
  const e = state.ok ? {} : state.fieldErrors ?? {};
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1 rounded-full bg-rebaixo p-1" role="group" aria-label="Tipo de movimentação">
        {TYPES.map(([k, l]) => (
          <button key={k} type="button" aria-pressed={type === k} onClick={() => setType(k)} className={cx("h-9 rounded-full text-apoio pointer-coarse:min-h-11", type === k ? "bg-acao text-acao-texto" : "text-tinta-2")}>{l}</button>
        ))}
      </div>
      <FormFeedback state={state} />
      <form action={action} key={type} className="grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="productId" value={productId} />
        <input type="hidden" name="type" value={type} />
        <Field label={`${type === "ADJUSTMENT" ? "Quantidade contada" : "Quantidade"} (${unit})`} htmlFor="mv-q" required error={e.quantity} className={type === "IN" ? undefined : "sm:col-span-2"}>
          <Input id="mv-q" name="quantity" inputMode="decimal" defaultValue={v.quantity} error={e.quantity} />
        </Field>
        {type === "IN" ? (
          <>
            <Field label="Custo unitário (R$)" htmlFor="mv-c" error={e.unitCost}><Input id="mv-c" name="unitCost" inputMode="decimal" placeholder="0,00" defaultValue={v.unitCost} error={e.unitCost} /></Field>
            <Field label="Lote" htmlFor="mv-l"><Input id="mv-l" name="lot" maxLength={60} defaultValue={v.lot} /></Field>
            <Field label="Validade" htmlFor="mv-e" error={e.expiresAt}><Input id="mv-e" name="expiresAt" type="date" defaultValue={v.expiresAt} error={e.expiresAt} /></Field>
            <Field label="Observação" htmlFor="mv-r" className="sm:col-span-2"><Input id="mv-r" name="reason" maxLength={300} placeholder="Ex.: nota fiscal 1234" defaultValue={v.reason} /></Field>
          </>
        ) : (
          <>
            <Field label="Lote" htmlFor="mv-lot" className="sm:col-span-2" error={e.lotId} hint={type === "OUT" ? "No automático, sai antes o que vence primeiro; vencidos ficam de fora." : undefined}>
              <Select id="mv-lot" name="lotId" defaultValue={v.lotId ?? ""} error={e.lotId}>
                <option value="">{type === "OUT" ? "Automático" : "Único lote com saldo"}</option>
                {lots.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </Select>
            </Field>
            <Field label="Motivo" htmlFor="mv-r" required className="sm:col-span-2" error={e.reason}>
              {type === "OUT" ? (
                <Select id="mv-r" name="reason" defaultValue={v.reason ?? OUT_REASONS[0]}>{OUT_REASONS.map((r) => <option key={r}>{r}</option>)}</Select>
              ) : (
                <Input id="mv-r" name="reason" maxLength={300} placeholder="Ex.: contagem mensal" defaultValue={v.reason} error={e.reason} />
              )}
            </Field>
            {type === "OUT" && evolutions.length > 0 && (
              <Field label="Atendimento" htmlFor="mv-ev" className="sm:col-span-2" error={e.evolutionId} hint="Opcional. O material aparece na evolução do paciente.">
                <Select id="mv-ev" name="evolutionId" defaultValue={v.evolutionId ?? ""} error={e.evolutionId}>
                  <option value="">Não ligar a um atendimento</option>
                  {evolutions.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                </Select>
              </Field>
            )}
          </>
        )}
        <SubmitButton className="sm:col-span-2" pendingText="Registrando…">Registrar {type === "IN" ? "entrada" : type === "OUT" ? "saída" : "contagem"}</SubmitButton>
      </form>
    </div>
  );
}
