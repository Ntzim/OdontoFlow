"use client";

import { useState } from "react";
import { UserRound, Image as ImageIcon, PenLine, Save, Trash2 } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { saveProfessionalAction } from "@/server/actions/settings";
import { Field, FormSection, PanelHeader, cx } from "@/components/ui";
import { Input, Select, SubmitButton, Textarea } from "@/components/form";
import { FormFeedback } from "@/components/feedback";
import { UF } from "@/lib/validation";
import { WEEKDAYS, type DayHours } from "@/lib/hours";
import { formatPhone } from "@/lib/format";

type P = {
  fullName: string; displayName: string; title: string; cro: string; croUf: string; specialties: string;
  phone: string; whatsapp: string; email: string; serviceInfo: string; brandColor: string;
  logoFileId: string | null; signatureFileId: string | null;
};

function ImagePicker({ name, label, hint, fileId, icon: Icon }: { name: string; label: string; hint: string; fileId: string | null; icon: typeof ImageIcon }) {
  const [preview, setPreview] = useState<string | null>(fileId ? `/api/arquivos/${fileId}` : null);
  const [remove, setRemove] = useState(false);
  return (
    <div className="sm:col-span-3">
      <p className="mb-1.5 text-apoio font-medium text-tinta-2">{label}</p>
      <div className="flex items-center gap-4 rounded-2xl border border-dashed border-linha-forte p-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-rebaixo">
          {preview && !remove ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt={`Pré-visualização: ${label}`} className="h-full w-full object-contain" />
          ) : (
            <Icon size={24} className="text-tinta-3" aria-hidden />
          )}
        </div>
        <div className="min-w-0 space-y-2">
          <input
            type="file"
            aria-label={`${label}: escolher imagem`}
            name={name}
            accept="image/png,image/jpeg"
            className="block w-full text-apoio text-tinta-2 file:mr-3 file:rounded-full file:border-0 file:bg-acao-suave file:px-3 file:py-1.5 file:text-apoio file:text-acao"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setPreview(URL.createObjectURL(f));
                setRemove(false);
              }
            }}
          />
          <p className="text-legenda text-tinta-3">{hint}</p>
          {fileId && !remove && (
            <button type="button" onClick={() => setRemove(true)} className="inline-flex items-center gap-1 text-apoio text-erro hover:underline">
              <Trash2 size={13} /> Remover
            </button>
          )}
          {remove && <input type="hidden" name={name === "logo" ? "removeLogo" : "removeSignature"} value="1" />}
        </div>
      </div>
    </div>
  );
}

export function ProfessionalForm({ p, hours }: { p: P; hours: Record<string, DayHours> }) {
  const [state, action] = useSafeAction(saveProfessionalAction);
  const v = { ...p, ...(state.values ?? {}) } as Record<string, string>;
  const e = state.fieldErrors ?? {};
  const [days, setDays] = useState(hours);

  return (
    <form action={action} className="space-y-6" noValidate>
      <PanelHeader icon={UserRound} title="Dados profissionais" subtitle="Aparecem no cabeçalho e na assinatura de todos os documentos." />
      <FormFeedback state={state} />

      <FormSection title="Identificação" description="Como você aparece nos documentos.">
        <Field label="Nome completo" htmlFor="fullName" error={e.fullName} required className="sm:col-span-6">
          <Input id="fullName" name="fullName" defaultValue={v.fullName} error={e.fullName} />
        </Field>
        <Field label="Nome de exibição" htmlFor="displayName" error={e.displayName} required hint="Ex.: Dra. Ana Laura Perini Fernandes" className="sm:col-span-3">
          <Input id="displayName" name="displayName" defaultValue={v.displayName} error={e.displayName} />
        </Field>
        <Field label="Título" htmlFor="title" error={e.title} required hint="Ex.: Cirurgiã-Dentista – Clínico Geral" className="sm:col-span-3">
          <Input id="title" name="title" defaultValue={v.title} error={e.title} />
        </Field>
        <Field label="CRO" htmlFor="cro" error={e.cro} required className="sm:col-span-2">
          <Input id="cro" name="cro" inputMode="numeric" defaultValue={v.cro} error={e.cro} />
        </Field>
        <Field label="UF do CRO" htmlFor="croUf" error={e.croUf} required className="sm:col-span-1">
          <Select id="croUf" name="croUf" defaultValue={v.croUf} error={e.croUf}>
            {UF.map((uf) => <option key={uf}>{uf}</option>)}
          </Select>
        </Field>
        <Field label="Especialidades registradas" htmlFor="specialties" hint="Separe por vírgula" className="sm:col-span-3">
          <Input id="specialties" name="specialties" defaultValue={v.specialties} placeholder="Ex.: Dentística, Endodontia" />
        </Field>
      </FormSection>

      <FormSection title="Contato" description="Telefone e e-mail impressos nos documentos.">
        <Field label="Telefone" htmlFor="phone" error={e.phone} className="sm:col-span-2">
          <Input id="phone" name="phone" inputMode="tel" defaultValue={formatPhone(v.phone)} error={e.phone} placeholder="(14) 98215-3942" />
        </Field>
        <Field label="WhatsApp" htmlFor="whatsapp" error={e.whatsapp} className="sm:col-span-2">
          <Input id="whatsapp" name="whatsapp" inputMode="tel" defaultValue={formatPhone(v.whatsapp)} error={e.whatsapp} />
        </Field>
        <Field label="E-mail profissional" htmlFor="email" error={e.email} className="sm:col-span-2">
          <Input id="email" name="email" type="email" defaultValue={v.email} error={e.email} />
        </Field>
        <Field label="Informações de atendimento" htmlFor="serviceInfo" hint="Ex.: convênios aceitos, atendimento infantil, urgências." className="sm:col-span-6">
          <Textarea id="serviceInfo" name="serviceInfo" defaultValue={v.serviceInfo} rows={3} />
        </Field>
      </FormSection>

      <FormSection title="Identidade visual" description="O logo vai no cabeçalho do prontuário e como marca d'água no atestado. A assinatura digitalizada é opcional.">
        <ImagePicker name="logo" label="Logo" hint="PNG com fundo transparente fica melhor (PNG ou JPG, até 5 MB). Vai na faixa do prontuário e como marca d’água do papel timbrado." fileId={p.logoFileId} icon={ImageIcon} />
        <ImagePicker name="signature" label="Assinatura digitalizada" hint="Assinatura e carimbo em PNG ou JPG (até 5 MB). Sai acima de “Assinatura e carimbo” nos documentos." fileId={p.signatureFileId} icon={PenLine} />
        <Field label="Cor dos documentos" htmlFor="brandColor" hint="Usada nas faixas e títulos dos PDFs." className="sm:col-span-2">
          <div className="flex items-center gap-2">
            <input id="brandColor" name="brandColor" type="color" defaultValue={v.brandColor} className="h-10 w-14 cursor-pointer rounded-xl border border-linha bg-superficie p-1" />
            <span className="text-apoio text-tinta-3">Padrão: azul-petróleo #3B87AE</span>
          </div>
        </Field>
      </FormSection>

      <FormSection title="Horário de atendimento" description="Usado pela agenda para mostrar horários livres.">
        <div className="sm:col-span-6 space-y-2">
          {WEEKDAYS.map((w) => {
            const d = days[w.key];
            return (
              <div key={w.key} className={cx("grid grid-cols-1 items-center gap-2 rounded-2xl px-3 py-2.5 sm:grid-cols-[120px_1fr] sm:gap-3", d.active ? "bg-rebaixo" : "")}>
                <label className="flex items-center gap-2 text-corpo text-tinta-1">
                  <input
                    type="checkbox"
                    name={`h_${w.key}_active`}
                    checked={d.active}
                    onChange={(ev) => setDays({ ...days, [w.key]: { ...d, active: ev.target.checked } })}
                    className="accent-[var(--acao)]"
                  />
                  <span className="first-letter:uppercase">{w.label}</span>
                </label>
                {d.active ? (
                  <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
                    {([
                      ["start", "Início", d.start],
                      ["end", "Fim", d.end],
                      ["bstart", "Intervalo de", d.breakStart ?? ""],
                      ["bend", "Intervalo até", d.breakEnd ?? ""],
                    ] as const).map(([k, lbl, val]) => (
                      <label key={k} className="flex flex-col gap-1 text-legenda text-tinta-3">
                        {lbl}
                        <input aria-label={`${lbl} – ${w.label}`} type="time" name={`h_${w.key}_${k}`} defaultValue={val} className="campo !py-1.5" />
                      </label>
                    ))}
                  </div>
                ) : (
                  <span className="text-apoio text-tinta-3">Sem atendimento</span>
                )}
              </div>
            );
          })}
        </div>
      </FormSection>

      <div className="flex justify-end border-t border-linha pt-5">
        <SubmitButton icon={Save}>Salvar dados profissionais</SubmitButton>
      </div>
    </form>
  );
}
