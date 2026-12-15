"use client";

import { useState } from "react";
import { Save, AlertTriangle } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { saveClinicalFormAction } from "@/server/actions/clinical";
import type { FieldSpec, FormSpec, YesNo } from "@/lib/clinical-forms";
import { cx } from "@/components/ui";
import { SubmitButton } from "@/components/form";
import { FormFeedback } from "@/components/feedback";
import { SaveBar } from "@/components/save-bar";
import { useUnsaved } from "@/components/unsaved";
import { DraftBanner, DraftStatus, useDraft } from "@/components/draft";
import type { StoredDraft } from "@/lib/drafts";

type Data = Record<string, unknown>;

function YesNoField({ f, value, onChange, disabled }: { f: Extract<FieldSpec, { type: "yesno" }>; value: YesNo; onChange: (v: YesNo) => void; disabled: boolean }) {
  const yes = value.answer === "yes";
  const btn = (ans: "yes" | "no", label: string) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange({ ...value, answer: value.answer === ans ? "" : ans })}
      aria-pressed={value.answer === ans}
      className={cx(
        "h-10 min-w-16 rounded-full border px-4 text-corpo pointer-coarse:min-h-11 transition-colors disabled:opacity-60",
        value.answer === ans
          ? ans === "yes"
            ? f.alert ? "border-erro bg-erro text-superficie" : "border-acao bg-acao text-acao-texto"
            : "border-tinta-2 bg-rebaixo font-medium text-tinta-1"
          : "border-borda-campo text-tinta-2 hover:bg-hover",
      )}
    >
      {label}
    </button>
  );
  return (
    <div className={cx("rounded-2xl px-3 py-2.5", yes && f.alert ? "bg-erro-suave/60" : yes ? "bg-rebaixo" : "")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-corpo text-tinta-1">
          {f.label}
          {f.hint && <span className="ml-1.5 text-legenda text-tinta-3">({f.hint})</span>}
          {yes && f.alert && <AlertTriangle size={14} className="ml-1.5 inline text-erro" aria-label="Atenção" />}
        </span>
        <span className="flex gap-1.5" role="group" aria-label={f.label}>
          {btn("yes", "Sim")}
          {btn("no", "Não")}
        </span>
      </div>
      {(yes || f.alwaysDetail || value.detail) && (
        <input
          className="campo mt-2"
          placeholder={f.detailLabel ?? "Detalhes"}
          aria-label={`${f.label} – ${f.detailLabel ?? "detalhes"}`}
          value={value.detail ?? ""}
          disabled={disabled}
          onChange={(e) => onChange({ ...value, detail: e.target.value })}
        />
      )}
    </div>
  );
}

export function ClinicalFormEditor({
  spec,
  patientId,
  initial,
  canWrite,
  defaultDeclaredBy,
  stored = null,
  base,
  autosave,
}: {
  spec: FormSpec;
  patientId: string;
  initial: Data | null;
  canWrite: boolean;
  defaultDeclaredBy: string;
  /** rascunho deste usuário, se houver */
  stored?: StoredDraft | null;
  /** versão sobre a qual se está escrevendo */
  base: string;
  autosave: boolean;
}) {
  const [state, action] = useSafeAction(saveClinicalFormAction);
  const draft = useDraft({ patientId, draftKey: spec.type, base, stored, enabled: canWrite && autosave, state });
  const saved: Data = { declaredBy: defaultDeclaredBy, ...(initial ?? {}) };
  const [data, setData] = useState<Data>(() => (draft.found === "restored" ? { ...saved, ...stored!.data } : saved));
  const { dirty, touch, clean } = useUnsaved(spec.title, state, draft.kept);
  const set = (k: string, v: unknown) => {
    touch();
    const next = { ...data, [k]: v };
    setData(next);
    draft.save(next);
  };
  const disabled = !canWrite;

  const renderField = (f: FieldSpec) => {
    const id = `${spec.type}-${f.key}`;
    switch (f.type) {
      case "yesno":
        return <YesNoField key={f.key} f={f} value={(data[f.key] as YesNo) ?? {}} onChange={(v) => set(f.key, v)} disabled={disabled} />;
      case "check":
        return (
          <label key={f.key} className={cx("flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-corpo pointer-coarse:min-h-11", data[f.key] ? "border-acao bg-acao-suave text-tinta-1" : "border-linha text-tinta-2")}>
            <input type="checkbox" checked={data[f.key] === true} disabled={disabled} onChange={(e) => set(f.key, e.target.checked)} className="accent-[var(--acao)]" />
            {f.label}
          </label>
        );
      case "choice":
        return (
          <div key={f.key} className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-apoio font-medium text-tinta-2">{f.label}</span>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={f.label}>
              {f.options.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={data[f.key] === o.value}
                  disabled={disabled}
                  onClick={() => set(f.key, data[f.key] === o.value ? "" : o.value)}
                  className={cx("h-10 rounded-full border px-4 text-corpo pointer-coarse:min-h-11", data[f.key] === o.value ? "border-acao bg-acao text-acao-texto" : "border-linha text-tinta-2 hover:bg-hover")}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        );
      case "date":
        return (
          <label key={f.key} htmlFor={id} className="flex flex-col gap-1.5">
            <span className="text-apoio font-medium text-tinta-2">{f.label}</span>
            <input id={id} type="date" className="campo" value={(data[f.key] as string) ?? ""} disabled={disabled} onChange={(e) => set(f.key, e.target.value)} />
          </label>
        );
      case "text":
        return (
          <label key={f.key} htmlFor={id} className={cx("flex flex-col gap-1.5", f.span === 2 && "sm:col-span-2")}>
            <span className="text-apoio font-medium text-tinta-2">{f.label}</span>
            <input id={id} className="campo" placeholder={f.placeholder} value={(data[f.key] as string) ?? ""} disabled={disabled} onChange={(e) => set(f.key, e.target.value)} />
          </label>
        );
      case "textarea":
        return (
          <label key={f.key} htmlFor={id} className={cx("flex flex-col gap-1.5", f.span === 2 && "sm:col-span-2")}>
            <span className="text-apoio font-medium text-tinta-2">{f.label}</span>
            <textarea id={id} className="campo" rows={f.rows ?? 3} placeholder={f.placeholder} value={(data[f.key] as string) ?? ""} disabled={disabled} onChange={(e) => set(f.key, e.target.value)} />
          </label>
        );
    }
  };

  return (
    <form action={action} onSubmit={draft.pause} className="space-y-7">
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="type" value={spec.type} />
      <input type="hidden" name="data" value={JSON.stringify(data)} />
      <FormFeedback state={state} />
      <DraftBanner
        stored={stored}
        found={draft.found}
        onUse={() => {
          const next = { ...saved, ...stored!.data };
          setData(next);
          draft.accept(next);
          touch();
        }}
        onDiscard={async () => {
          const restored = draft.found === "restored";
          if (!(await draft.discard())) return false;
          if (restored) {
            setData(saved);
            clean();
          }
          return true;
        }}
      />
      {spec.sections.map((s) => (
        <section key={s.title} className="space-y-3">
          <h3 className="text-titulo font-medium text-marca">{s.title}</h3>
          {s.description && <p className="text-apoio text-tinta-3">{s.description}</p>}
          <div className={cx(s.layout === "list" ? "grid gap-1.5 lg:grid-cols-2" : s.layout === "checks" ? "grid gap-2 sm:grid-cols-2 lg:grid-cols-3" : "grid gap-4 sm:grid-cols-2")}>
            {s.fields.map(renderField)}
          </div>
        </section>
      ))}

      {spec.declaration && (
        <section className="rounded-2xl border border-linha bg-rebaixo/60 p-4">
          <label className="flex items-start gap-2.5 text-corpo text-tinta-1">
            <input type="checkbox" checked={data.declarationAccepted === true} disabled={disabled} onChange={(e) => set("declarationAccepted", e.target.checked)} className="mt-0.5 accent-[var(--acao)]" />
            <span>{spec.declaration}</span>
          </label>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-apoio text-tinta-2">Declarado por (paciente ou responsável legal)</span>
              <input className="campo" value={(data.declaredBy as string) ?? ""} disabled={disabled} onChange={(e) => set("declaredBy", e.target.value)} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-apoio text-tinta-2">Local</span>
              <input className="campo" value={(data.place as string) ?? ""} placeholder="Cidade" disabled={disabled} onChange={(e) => set("place", e.target.value)} />
            </label>
          </div>
          <p className="mt-2 text-legenda text-tinta-3">A assinatura do paciente é colhida no prontuário impresso (Documentos › Prontuário completo).</p>
        </section>
      )}

      {canWrite && (
        <SaveBar dirty={dirty || draft.found === "restored"} draft={draft.found === "conflict" ? undefined : draft.status.kind === "idle" ? (draft.found ? "Rascunho recuperado, ainda não registrado" : undefined) : <DraftStatus status={draft.status} />} note="Cada salvamento cria uma nova versão; as anteriores ficam guardadas.">
          <SubmitButton icon={Save}>Salvar {spec.title.toLowerCase()}</SubmitButton>
        </SaveBar>
      )}
    </form>
  );
}
