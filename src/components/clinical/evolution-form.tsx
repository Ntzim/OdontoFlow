"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Save, Lock, Info } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { saveEvolutionAction } from "@/server/actions/clinical";
import { Alert, Field, LinkButton } from "@/components/ui";
import { Input, SubmitButton, Textarea } from "@/components/form";
import { FormFeedback } from "@/components/feedback";
import { useUnsaved } from "@/components/unsaved";
import { DraftBanner, DraftStatus, useDraft } from "@/components/draft";
import { EVOLUTION_FIELDS, type StoredDraft } from "@/lib/drafts";

export type EvolutionDraft = {
  id?: string; amendsId?: string; performedAt: string; procedure: string; teeth: string; materials: string; anesthetics: string;
  description: string; complications: string; instructions: string; notes: string;
};

export function EvolutionForm({ patientId, draft, procedures, mode, draftKey, base, stored }: { draftKey: string; base: string; stored: StoredDraft | null; patientId: string; draft: EvolutionDraft; procedures: string[]; mode: "new" | "edit" | "amend" }) {
  const [state, action] = useSafeAction(saveEvolutionAction);
  const auto = useDraft({ patientId, draftKey, base, stored, enabled: true, state });
  const { dirty, touch, clean } = useUnsaved("Evolução clínica", state, auto.kept);
  const [useStored, setUseStored] = useState(auto.found === "restored");
  const [round, setRound] = useState(0); // refaz os campos ao usar ou descartar o rascunho
  const onChange = (ev: FormEvent<HTMLFormElement>) => {
    touch();
    const f = new FormData(ev.currentTarget);
    auto.save(Object.fromEntries(EVOLUTION_FIELDS.map((k) => [k, String(f.get(k) ?? "")])));
  };
  const router = useRouter();
  useEffect(() => {
    if (state.ok) router.replace(`/pacientes/${patientId}/prontuario#evolucoes`);
  }, [state, router, patientId]);
  const v = { ...draft, ...(useStored ? stored?.data : {}), ...(state.values ?? {}) } as Record<string, string>;
  const e = state.fieldErrors ?? {};

  return (
    <form action={action} onChange={onChange} onSubmit={auto.pause} className="space-y-4" noValidate>
      <input type="hidden" name="$draftKey" value={draftKey} />
      <input type="hidden" name="patientId" value={patientId} />
      {draft.id && <input type="hidden" name="id" value={draft.id} />}
      {draft.amendsId && <input type="hidden" name="amendsId" value={draft.amendsId} />}
      <FormFeedback state={state} />
      <DraftBanner
        stored={stored}
        found={auto.found}
        onUse={() => {
          setUseStored(true);
          setRound((n) => n + 1);
          auto.accept(stored!.data);
          touch();
        }}
        onDiscard={async () => {
          const restored = auto.found === "restored";
          if (!(await auto.discard())) return false;
          if (restored) {
            setUseStored(false);
            setRound((n) => n + 1);
            clean();
          }
          return true;
        }}
      />
      {mode === "amend" && (
        <Alert tone="info">
          <span className="inline-flex items-start gap-2"><Info size={16} className="mt-0.5 shrink-0" aria-hidden />A evolução original continua intacta. Esta correção é um novo registro, ligado a ela, com data, hora e autor.</span>
        </Alert>
      )}
      <div key={round} className="grid grid-cols-1 gap-4 sm:grid-cols-6">
        <Field label="Data e hora" htmlFor="performedAt" error={e.performedAt} required className="sm:col-span-2">
          <Input id="performedAt" name="performedAt" type="datetime-local" defaultValue={v.performedAt} error={e.performedAt} />
        </Field>
        <Field label="Procedimento realizado" htmlFor="procedure" error={e.procedure} required className="sm:col-span-4">
          <Input id="procedure" name="procedure" list="lista-procedimentos" defaultValue={v.procedure} error={e.procedure} placeholder="Ex.: Restauração em resina" />
          <datalist id="lista-procedimentos">{procedures.map((p) => <option key={p} value={p} />)}</datalist>
        </Field>
        <Field label="Dentes envolvidos" htmlFor="teeth" error={e.teeth} hint="Ex.: 16, 17 (faces O, M)" className="sm:col-span-2">
          <Input id="teeth" name="teeth" defaultValue={v.teeth} error={e.teeth} />
        </Field>
        <Field label="Anestésico" htmlFor="anesthetics" error={e.anesthetics} hint="Tipo, concentração e nº de tubetes, se aplicável" className="sm:col-span-4">
          <Input id="anesthetics" name="anesthetics" defaultValue={v.anesthetics} error={e.anesthetics} />
        </Field>
        <Field label="Materiais utilizados" htmlFor="materials" error={e.materials} className="sm:col-span-6">
          <Input id="materials" name="materials" defaultValue={v.materials} error={e.materials} placeholder="Ex.: resina A2, adesivo, isolamento absoluto" />
        </Field>
        <Field label="Descrição técnica" htmlFor="description" error={e.description} className="sm:col-span-6">
          <Textarea id="description" name="description" rows={4} defaultValue={v.description} error={e.description} />
        </Field>
        <Field label="Intercorrências" htmlFor="complications" error={e.complications} className="sm:col-span-3">
          <Textarea id="complications" name="complications" rows={3} defaultValue={v.complications} error={e.complications} placeholder="Sem intercorrências" />
        </Field>
        <Field label="Orientações fornecidas" htmlFor="instructions" error={e.instructions} className="sm:col-span-3">
          <Textarea id="instructions" name="instructions" rows={3} defaultValue={v.instructions} error={e.instructions} />
        </Field>
        <Field label="Observações" htmlFor="notes" error={e.notes} className="sm:col-span-6">
          <Textarea id="notes" name="notes" rows={2} defaultValue={v.notes} error={e.notes} />
        </Field>
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-linha pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="inline-flex items-center gap-1.5 text-apoio text-tinta-3"><Lock size={13} aria-hidden /> {dirty ? <>{auto.status.kind === "idle" ? "Alterações não salvas" : <DraftStatus status={auto.status} />}. Depois de finalizada, a evolução não muda mais.</> : "Depois de finalizada, a evolução não pode mais ser editada."}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <LinkButton href={`/pacientes/${patientId}/prontuario#evolucoes`} variant="fantasma">Cancelar</LinkButton>
          {mode !== "amend" && <SubmitButton variant="secundario" icon={Save} pendingText="Salvando…">Salvar rascunho</SubmitButton>}
          <SubmitButton name="$finalize" value="1" icon={Lock} pendingText="Finalizando…">{mode === "amend" ? "Registrar correção" : "Finalizar evolução"}</SubmitButton>
        </div>
      </div>
    </form>
  );
}
