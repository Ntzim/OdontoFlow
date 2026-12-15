"use client";

import { useState } from "react";
import { Eye, FileCheck2, Info, TriangleAlert } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { issueDocumentAction } from "@/server/actions/documents";
import { CHART_SECTIONS, DOC_META, PLACEHOLDERS, pendingBlanks, type DocKind } from "@/lib/documents";
import { Field, FormSection, buttonClass, cx } from "@/components/ui";
import { Input, Select, SubmitButton, Textarea } from "@/components/form";
import { FormFeedback } from "@/components/feedback";
import { SaveBar } from "@/components/save-bar";
import { useUnsaved } from "@/components/unsaved";

export function DocumentForm({
  kind,
  patientId,
  initialBody,
  initialAmount,
  locations,
  hasLogo,
}: {
  kind: DocKind;
  patientId: string;
  initialBody: string;
  initialAmount?: string;
  locations: { id: string; label: string }[];
  hasLogo: boolean;
}) {
  const meta = DOC_META[kind];
  const [state, action] = useSafeAction(issueDocumentAction);
  const { dirty, touch } = useUnsaved(meta.label, state);
  const [body, setBody] = useState(initialBody);
  const [sections, setSections] = useState<string[]>(CHART_SECTIONS.filter((s) => s.key !== "contrato").map((s) => s.key));
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};
  const blanks = pendingBlanks(body);
  const isChart = kind === "CHART";
  const letterhead = meta.layout === "letterhead";

  return (
    <form action={action} onChange={touch} className="space-y-4">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="patientId" value={patientId} />
      <FormFeedback state={state} />

      <FormSection title="Cabeçalho e rodapé" description={letterhead ? "O endereço e o telefone do local escolhido vão na faixa do rodapé." : "O endereço do local aparece na ficha clínica e no contrato."}>
        <Field label="Local de atendimento" htmlFor="locationId" error={e.locationId} className="sm:col-span-4" required={letterhead}>
          <Select id="locationId" name="locationId" defaultValue={v.locationId ?? locations[0]?.id ?? ""} error={e.locationId}>
            {!letterhead && <option value="">Sem endereço</option>}
            {locations.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </Select>
        </Field>
        {letterhead && (
          <Field label="Título impresso" htmlFor="title" className="sm:col-span-2" hint={kind === "CERTIFICATE" ? "Em branco, como no modelo do atestado" : undefined}>
            <Input id="title" name="title" defaultValue={v.title ?? meta.printTitle} maxLength={120} />
          </Field>
        )}
      </FormSection>

      {isChart && (
        <FormSection title="Partes do prontuário" description="Sem registro no sistema, a parte sai com as linhas em branco para preencher à mão, como no papel.">
          <div className="grid gap-2 sm:col-span-6 sm:grid-cols-2">
            {CHART_SECTIONS.map((s) => (
              <label key={s.key} className={cx("flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-corpo pointer-coarse:min-h-11", sections.includes(s.key) ? "border-acao bg-acao-suave" : "border-linha")}>
                <input
                  type="checkbox"
                  name="sections"
                  value={s.key}
                  checked={sections.includes(s.key)}
                  onChange={(ev) => setSections((cur) => (ev.target.checked ? [...cur, s.key] : cur.filter((k) => k !== s.key)))}
                  className="accent-[var(--acao)]"
                />
                {s.label}
              </label>
            ))}
          </div>
          {e.sections && <p className="text-apoio text-erro sm:col-span-6" role="alert">{e.sections}</p>}
          <div className="flex gap-2 sm:col-span-6">
            <button type="button" className="text-apoio text-marca hover:underline" onClick={() => setSections(CHART_SECTIONS.map((s) => s.key))}>Marcar todas</button>
            <span className="text-tinta-3">·</span>
            <button type="button" className="text-apoio text-marca hover:underline" onClick={() => setSections([])}>Desmarcar</button>
          </div>
        </FormSection>
      )}

      {(kind === "CONTRACT" || (isChart && sections.includes("contrato"))) && (
        <FormSection title="Dados do contrato" description="Em branco, o campo sai com linha para preencher à mão.">
          <Field label="Valor total dos honorários (R$)" htmlFor="amount" error={e.amount} className="sm:col-span-3">
            <Input id="amount" name="amount" inputMode="decimal" placeholder="0,00" defaultValue={v.amount ?? initialAmount} error={e.amount} />
          </Field>
          <Field label="Antecedência mínima para desmarcar (horas)" htmlFor="noticeHours" error={e.noticeHours} className="sm:col-span-3">
            <Input id="noticeHours" name="noticeHours" inputMode="numeric" defaultValue={v.noticeHours ?? "24"} error={e.noticeHours} />
          </Field>
        </FormSection>
      )}

      {letterhead && (
        <FormSection title="Conteúdo" description={meta.bodyHint ?? "Revise o texto. Trechos entre colchetes precisam ser completados antes de emitir."}>
          {meta.amount && (
            <Field label="Valor recebido (R$)" htmlFor="amount" error={e.amount} required className="sm:col-span-2">
              <Input id="amount" name="amount" inputMode="decimal" placeholder="0,00" defaultValue={v.amount ?? initialAmount} error={e.amount} />
            </Field>
          )}
          <Field label="Texto do documento" htmlFor="body" error={e.body} className="sm:col-span-6" required>
            <Textarea
              id="body"
              name="body"
              rows={kind === "PRESCRIPTION" ? 14 : 10}
              value={body}
              onChange={(ev) => setBody(ev.target.value)}
              error={e.body}
              placeholder={kind === "PRESCRIPTION" ? "Uso …\n\n1. …" : undefined}
              className="font-[inherit] leading-relaxed"
            />
          </Field>
          {blanks.length > 0 && (
            <p className="flex items-start gap-2 rounded-xl bg-aviso-suave px-3 py-2 text-apoio text-tinta-1 sm:col-span-6">
              <TriangleAlert size={15} className="mt-0.5 shrink-0 text-aviso" aria-hidden />
              Falta completar: {blanks.join(", ")}
            </p>
          )}
          {meta.cid && (
            <Field label="CID (opcional)" htmlFor="cid" className="sm:col-span-2" hint="Só com autorização do paciente.">
              <Input id="cid" name="cid" defaultValue={v.cid} maxLength={20} placeholder="Ex.: K02.1" />
            </Field>
          )}
          <details className="text-apoio text-tinta-2 sm:col-span-6">
            <summary className="cursor-pointer text-marca pointer-coarse:flex pointer-coarse:min-h-11 pointer-coarse:items-center">Marcadores que o sistema preenche</summary>
            <ul className="mt-2 grid gap-1 sm:grid-cols-2">
              {PLACEHOLDERS.map((p) => (
                <li key={p.key}><code className="rounded bg-rebaixo px-1.5 py-0.5 text-legenda">{`{{${p.key}}}`}</code> {p.label}</li>
              ))}
            </ul>
          </details>
        </FormSection>
      )}

      {!hasLogo && (
        <p className="flex items-center gap-2 text-apoio text-tinta-3">
          <Info size={14} aria-hidden /> Sem logo cadastrado: o documento usa um dente desenhado na cor da marca. Envie o logo (PNG ou JPG) em Configurações.
        </p>
      )}

      <SaveBar dirty={dirty} note="Depois de emitido, o PDF não muda: para corrigir, anule e emita outro.">
        <button type="submit" formAction="/api/documentos/previa" formMethod="post" formTarget="_blank" formNoValidate className={buttonClass("secundario")}>
          <Eye size={16} aria-hidden /> Pré-visualizar
        </button>
        <SubmitButton icon={FileCheck2} pendingText="Gerando PDF…">Emitir documento</SubmitButton>
      </SaveBar>
    </form>
  );
}
