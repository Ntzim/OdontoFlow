"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, Plus, Save, Trash2, UserPlus, ShieldAlert } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import type { ActionState } from "@/lib/action";
import { Alert, Button, Field, FormSection, LinkButton } from "@/components/ui";
import { Input, Select, SubmitButton, Textarea } from "@/components/form";
import { FormFeedback } from "@/components/feedback";
import { SaveBar } from "@/components/save-bar";
import { useUnsaved } from "@/components/unsaved";
import { useCep } from "@/components/cep";
import { UF } from "@/lib/validation";
import { KINSHIP, MARITAL, PATIENT_STATUS_LABEL, SEX, SOURCES } from "@/lib/patient-schema";
import { ageFrom, formatCep, formatCpf, formatPhone, maskCep, maskCpf, maskPhone, parseDateOnly } from "@/lib/format";

export type GuardianDraft = {
  id?: string;
  key: string;
  name: string; cpf: string; rg: string; rgIssuer: string; maritalStatus: string; phone: string; email: string;
  address: string; kinship: string; relation: string; isTreatmentResponsible: boolean;
};

export type PatientDefaults = Record<string, string> & { id?: string };

const emptyGuardian = (): GuardianDraft => ({
  key: Math.random().toString(36).slice(2),
  name: "", cpf: "", rg: "", rgIssuer: "", maritalStatus: "", phone: "", email: "", address: "", kinship: "", relation: "", isTreatmentResponsible: true,
});

/** Bloco complementar: recolhido no cadastro novo, mostra o que tem dentro e abre sozinho quando há erro ou dado. */
function MoreSection({ title, description, open: initial, force, children }: { title: string; description: string; open: boolean; force?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(initial);
  const shown = open || !!force;
  return (
    <details open={shown} onToggle={(e) => setOpen(e.currentTarget.open)} className="group border-t border-linha">
      <summary className="-mx-2 flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-2xl px-2 py-3 hover:bg-hover [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-corpo font-medium text-tinta-1">{title}</span>
          <span className="block text-apoio text-tinta-3">{description}</span>
        </span>
        <ChevronDown size={18} className="shrink-0 text-tinta-3 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <fieldset className="grid grid-cols-1 gap-4 pt-2 pb-6 sm:grid-cols-6">
        <legend className="sr-only">{title}</legend>
        {children}
      </fieldset>
    </details>
  );
}

export function PatientForm({
  action,
  defaults,
  guardians: initialGuardians,
  mode,
}: {
  action: (s: ActionState, f: FormData) => Promise<ActionState>;
  defaults: PatientDefaults;
  guardians: GuardianDraft[];
  mode: "create" | "edit";
}) {
  const [state, formAction] = useSafeAction(action);
  const v: Record<string, string> = { ...defaults, ...(state.values ?? {}) };
  const e = state.fieldErrors ?? {};
  const [guardians, setGuardians] = useState<GuardianDraft[]>(initialGuardians);
  const [birth, setBirth] = useState(v.birthDate ?? "");
  const age = ageFrom(parseDateOnly(birth));
  const { dirty, touch } = useUnsaved(mode === "create" ? "Novo paciente" : "Dados do paciente", state);
  const edit = mode === "edit";
  const cep = useCep();
  const has = (...names: string[]) => names.some((n) => e[n]);
  const minor = age !== null && age < 18;

  const setG = (key: string, patch: Partial<GuardianDraft>) => {
    touch();
    setGuardians((gs) => gs.map((g) => (g.key === key ? { ...g, ...patch } : g)));
  };

  // Responsáveis vão como JSON; campos vazios viram ausentes para a validação
  const guardiansJson = JSON.stringify(
    guardians.map(({ key: _k, ...g }) => {
      void _k;
      return Object.fromEntries(Object.entries(g).map(([k, val]) => [k, typeof val === "string" ? val.trim() || undefined : val]));
    }),
  );

  const text = (name: string, label: string, opts: { span?: string; required?: boolean; hint?: string; type?: string; inputMode?: "numeric" | "tel" | "email"; fmt?: (s: string) => string; mask?: (s: string) => string; focus?: boolean; placeholder?: string; after?: (el: HTMLInputElement) => void } = {}) => (
    <Field label={label} htmlFor={name} error={e[name]} required={opts.required} hint={opts.hint} className={opts.span ?? "sm:col-span-3"}>
      <Input
        id={name}
        name={name}
        type={opts.type ?? "text"}
        inputMode={opts.inputMode}
        placeholder={opts.placeholder}
        defaultValue={opts.fmt ? opts.fmt(v[name] ?? "") : v[name] ?? ""}
        error={e[name]}
        autoComplete="off"
        autoFocus={opts.focus}
        onInput={opts.mask ? (ev) => {
          opts.after?.(ev.currentTarget);
          const el = ev.currentTarget;
          // Só formata com o cursor no fim, para não atrapalhar quem corrige no meio
          if (el.selectionStart === el.value.length) el.value = opts.mask!(el.value);
        } : undefined}
      />
    </Field>
  );

  const select = (name: string, label: string, options: readonly string[], span = "sm:col-span-2") => (
    <Field label={label} htmlFor={name} error={e[name]} className={span}>
      <Select id={name} name={name} defaultValue={v[name] ?? ""} error={e[name]}>
        <option value="">—</option>
        {options.map((o) => <option key={o}>{o}</option>)}
        {v[name] && !options.includes(v[name]) && <option>{v[name]}</option>}
      </Select>
    </Field>
  );

  return (
    <form action={formAction} onChange={touch} className="space-y-6" noValidate>
      {defaults.id && <input type="hidden" name="$id" value={defaults.id} />}
      <input type="hidden" name="$guardians" value={guardiansJson} />
      <FormFeedback state={state} />

      <FormSection title="Essencial" description="Só o nome é obrigatório. O resto pode ser completado depois, e o número do prontuário é criado sozinho.">
        {text("fullName", "Nome completo", { span: "sm:col-span-6", required: true, focus: !edit })}
        {text("socialName", "Nome social", { span: "sm:col-span-3", hint: "Como a pessoa prefere ser chamada" })}
        {text("cpf", "CPF", { span: "sm:col-span-3", inputMode: "numeric", fmt: formatCpf, mask: maskCpf, placeholder: "000.000.000-00" })}
        <Field label="Data de nascimento" htmlFor="birthDate" error={e.birthDate} hint={age !== null ? `${age} ${age === 1 ? "ano" : "anos"}${minor ? " · menor de idade" : ""}` : undefined} className="sm:col-span-3">
          <Input id="birthDate" name="birthDate" type="date" defaultValue={v.birthDate ?? ""} onChange={(ev) => setBirth(ev.target.value)} error={e.birthDate} max={new Date().toISOString().slice(0, 10)} />
        </Field>
        {select("sex", "Sexo", SEX, "sm:col-span-3")}
      </FormSection>

      <FormSection title="Contato" description="Ao menos uma forma de contato. O WhatsApp é usado nos lembretes, só com a sua autorização.">
        {text("whatsapp", "WhatsApp", { span: "sm:col-span-3", inputMode: "tel", fmt: formatPhone, mask: maskPhone, placeholder: "(14) 99999-0000" })}
        {text("phone", "Telefone", { span: "sm:col-span-3", inputMode: "tel", fmt: formatPhone, mask: maskPhone })}
        {text("email", "E-mail", { span: "sm:col-span-6", type: "email", inputMode: "email" })}
      </FormSection>

      <div className="space-y-0">
      <MoreSection title="Documentos e dados civis" description="RG, nacionalidade, estado civil, profissão e situação" open={edit} force={has("rg", "rgIssuer", "nationality", "birthplace", "maritalStatus", "occupation", "status")}>
        {text("rg", "RG", { span: "sm:col-span-2" })}
        {text("rgIssuer", "Órgão expedidor", { span: "sm:col-span-2", placeholder: "SSP-SP" })}
        <Field label="Situação" htmlFor="status" className="sm:col-span-2">
          <Select id="status" name="status" defaultValue={v.status ?? "ACTIVE"}>
            {Object.entries(PATIENT_STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </Select>
        </Field>
        {text("nationality", "Nacionalidade", { span: "sm:col-span-2", placeholder: "Brasileira" })}
        {text("birthplace", "Naturalidade", { span: "sm:col-span-2", placeholder: "Cidade – UF" })}
        {select("maritalStatus", "Estado civil", MARITAL)}
        {text("occupation", "Profissão", { span: "sm:col-span-3" })}
      </MoreSection>

      <MoreSection title="Endereço" description="Residencial e profissional" open={edit} force={has("zip", "street", "number", "complement", "district", "city", "state", "workAddress")}>
        {text("zip", "CEP", { span: "sm:col-span-2", inputMode: "numeric", fmt: formatCep, mask: maskCep, after: cep.onCep })}
        {text("street", "Rua / avenida", { span: "sm:col-span-4" })}
        <div className={cep.active ? "sm:col-span-6" : "sr-only"}>{cep.status}</div>
        {text("number", "Número", { span: "sm:col-span-1" })}
        {text("complement", "Complemento", { span: "sm:col-span-2" })}
        {text("district", "Bairro", { span: "sm:col-span-3" })}
        {text("city", "Cidade", { span: "sm:col-span-4" })}
        <Field label="UF" htmlFor="state" className="sm:col-span-2">
          <Select id="state" name="state" defaultValue={v.state ?? ""}>
            <option value="">—</option>
            {UF.map((u) => <option key={u}>{u}</option>)}
          </Select>
        </Field>
        <Field label="Endereço profissional" htmlFor="workAddress" hint="Campo da ficha clínica" className="sm:col-span-6">
          <Textarea id="workAddress" name="workAddress" rows={2} defaultValue={v.workAddress ?? ""} />
        </Field>
      </MoreSection>

      <MoreSection title="Convênio e origem" description="Plano, indicação e primeiro atendimento" open={edit} force={has("insurance", "insuranceNumber", "source", "referredBy", "previousDentist", "firstVisitAt")}>
        {text("insurance", "Convênio", { span: "sm:col-span-3", placeholder: "Particular" })}
        {text("insuranceNumber", "Nº de inscrição", { span: "sm:col-span-3" })}
        {select("source", "Como chegou", SOURCES, "sm:col-span-3")}
        {text("referredBy", "Indicado por", { span: "sm:col-span-3" })}
        {text("previousDentist", "Cirurgião-dentista anterior", { span: "sm:col-span-3" })}
        {text("firstVisitAt", "Primeiro atendimento", { span: "sm:col-span-3", type: "date" })}
      </MoreSection>

      <MoreSection title="Responsável legal" description={minor ? "Obrigatório: paciente menor de idade" : "Para menores de idade ou quem precisa de representação (tutela, curatela)"} open={guardians.length > 0} force={minor || has("guardians")}>
        <div className="space-y-3 sm:col-span-6">
          {minor && guardians.length === 0 && (
            <Alert tone="aviso"><span className="inline-flex items-center gap-2"><ShieldAlert size={16} aria-hidden /> Paciente menor de idade: cadastre um responsável.</span></Alert>
          )}
          {e.guardians && <Alert tone="erro">{e.guardians}</Alert>}
          {guardians.map((g, i) => (
            <div key={g.key} className="rounded-2xl border border-linha bg-rebaixo/50 p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-corpo font-medium text-tinta-1">Responsável {i + 1}</p>
                <button type="button" onClick={() => { touch(); setGuardians((gs) => gs.filter((x) => x.key !== g.key)); }} className="inline-flex min-h-9 pointer-coarse:min-h-11 items-center gap-1 rounded-full px-3 py-1 text-apoio text-erro hover:bg-erro-suave">
                  <Trash2 size={13} /> Remover
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
                <Field label="Nome completo" required className="sm:col-span-4"><Input aria-label={`Nome do responsável ${i + 1}`} value={g.name} onChange={(ev) => setG(g.key, { name: ev.target.value })} /></Field>
                <Field label="Parentesco" className="sm:col-span-2">
                  <Select aria-label={`Parentesco do responsável ${i + 1}`} value={g.kinship} onChange={(ev) => setG(g.key, { kinship: ev.target.value })}>
                    <option value="">—</option>
                    {KINSHIP.map((k) => <option key={k}>{k}</option>)}
                  </Select>
                </Field>
                <Field label="CPF" className="sm:col-span-2"><Input inputMode="numeric" value={g.cpf} onChange={(ev) => setG(g.key, { cpf: maskCpf(ev.target.value) })} /></Field>
                <Field label="RG" className="sm:col-span-2"><Input value={g.rg} onChange={(ev) => setG(g.key, { rg: ev.target.value })} /></Field>
                <Field label="Órgão expedidor" className="sm:col-span-2"><Input value={g.rgIssuer} onChange={(ev) => setG(g.key, { rgIssuer: ev.target.value })} /></Field>
                <Field label="Telefone" className="sm:col-span-2"><Input inputMode="tel" value={g.phone} onChange={(ev) => setG(g.key, { phone: maskPhone(ev.target.value) })} /></Field>
                <Field label="E-mail" className="sm:col-span-2"><Input type="email" value={g.email} onChange={(ev) => setG(g.key, { email: ev.target.value })} /></Field>
                <Field label="Estado civil" className="sm:col-span-2">
                  <Select value={g.maritalStatus} onChange={(ev) => setG(g.key, { maritalStatus: ev.target.value })}>
                    <option value="">—</option>
                    {MARITAL.map((k) => <option key={k}>{k}</option>)}
                  </Select>
                </Field>
                <Field label="Relação com o paciente" hint="Ex.: responsável financeiro, curador" className="sm:col-span-3"><Input value={g.relation} onChange={(ev) => setG(g.key, { relation: ev.target.value })} /></Field>
                <Field label="Endereço" className="sm:col-span-3"><Input value={g.address} onChange={(ev) => setG(g.key, { address: ev.target.value })} /></Field>
                <label className="flex items-center gap-2 text-apoio text-tinta-2 sm:col-span-6">
                  <input type="checkbox" checked={g.isTreatmentResponsible} onChange={(ev) => setG(g.key, { isTreatmentResponsible: ev.target.checked })} className="accent-[var(--acao)]" />
                  Responsável pelo tratamento (assina prontuário, contrato e consentimentos)
                </label>
              </div>
            </div>
          ))}
          <Button icon={guardians.length ? Plus : UserPlus} size="sm" onClick={() => { touch(); setGuardians((gs) => [...gs, emptyGuardian()]); }}>
            {guardians.length ? "Adicionar outro responsável" : "Adicionar responsável"}
          </Button>
        </div>
      </MoreSection>

      <MoreSection title="Retorno e observações" description="Data de revisão e anotações gerais" open={edit} force={has("nextReviewAt", "notes")}>
        <Field label="Revisão / retorno em" htmlFor="nextReviewAt" hint="Gera alerta de retorno no dashboard" className="sm:col-span-2">
          <Input id="nextReviewAt" name="nextReviewAt" type="date" defaultValue={v.nextReviewAt ?? ""} />
        </Field>
        <Field label="Observações gerais" htmlFor="notes" className="sm:col-span-6">
          <Textarea id="notes" name="notes" rows={3} defaultValue={v.notes ?? ""} />
        </Field>
      </MoreSection>

      </div>

      <SaveBar dirty={dirty}>
        <LinkButton href={defaults.id ? `/pacientes/${defaults.id}` : "/pacientes"} variant="fantasma">Cancelar</LinkButton>
        <SubmitButton icon={Save} pendingText={mode === "create" ? "Cadastrando…" : "Salvando…"}>
          {mode === "create" ? "Cadastrar paciente" : "Salvar alterações"}
        </SubmitButton>
      </SaveBar>
    </form>
  );
}
