"use client";

import { useState } from "react";
import { CalendarCheck } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { saveAppointmentAction } from "@/server/actions/agenda";
import { Field, FormSection, LinkButton } from "@/components/ui";
import { Input, Select, SubmitButton, Textarea } from "@/components/form";
import { FormFeedback } from "@/components/feedback";
import { PatientPicker } from "@/components/patient-picker";

export type ApptDefaults = {
  id?: string;
  patient?: { id: string; name: string } | null;
  procedureId?: string;
  locationId?: string;
  treatmentPlanId?: string;
  day: string;
  time: string;
  duration: number;
  title?: string;
  notes?: string;
  isFitIn?: boolean;
};

export function AppointmentForm({
  defaults,
  procedures,
  locations,
}: {
  defaults: ApptDefaults;
  procedures: { id: string; name: string; durationMin: number }[];
  locations: { id: string; name: string }[];
}) {
  const [state, action] = useSafeAction(saveAppointmentAction);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  const [duration, setDuration] = useState(String(v.duration ?? defaults.duration));

  return (
    <form action={action} className="space-y-4">
      {defaults.id && <input type="hidden" name="id" value={defaults.id} />}
      {defaults.treatmentPlanId && <input type="hidden" name="treatmentPlanId" value={defaults.treatmentPlanId} />}
      <FormFeedback state={state} />
      <FormSection title="Paciente">
        <Field label="Paciente" error={e.patientId} required className="sm:col-span-6">
          <PatientPicker initial={defaults.patient} error={e.patientId} />
        </Field>
      </FormSection>
      <FormSection title="Quando" description="Fora do horário de atendimento ou em cima de outra consulta, só como encaixe.">
        <Field label="Data" htmlFor="day" error={e.day} required className="sm:col-span-2">
          <Input id="day" name="day" type="date" defaultValue={v.day ?? defaults.day} required error={e.day} />
        </Field>
        <Field label="Início" htmlFor="time" error={e.time} required className="sm:col-span-2">
          <Input id="time" name="time" type="time" step={300} defaultValue={v.time ?? defaults.time} required error={e.time} />
        </Field>
        <Field label="Duração (min)" htmlFor="duration" error={e.duration} required className="sm:col-span-2">
          <Input id="duration" name="duration" type="number" min={5} max={600} step={5} value={duration} onChange={(ev) => setDuration(ev.target.value)} required error={e.duration} />
        </Field>
        <label className="flex items-center gap-2 text-corpo sm:col-span-6">
          <input type="checkbox" name="isFitIn" defaultChecked={v.isFitIn ? v.isFitIn === "on" : defaults.isFitIn} className="accent-[var(--acao)]" />
          Encaixe (permite marcar sobre outra consulta ou fora do expediente)
        </label>
      </FormSection>
      <FormSection title="Detalhes">
        <Field label="Procedimento" htmlFor="procedureId" className="sm:col-span-3" hint="Ao escolher, a duração padrão do procedimento é sugerida.">
          <Select
            id="procedureId"
            name="procedureId"
            defaultValue={v.procedureId ?? defaults.procedureId ?? ""}
            onChange={(ev) => {
              const p = procedures.find((x) => x.id === ev.target.value);
              if (p) setDuration(String(p.durationMin));
            }}
          >
            <option value="">Consulta / avaliação</option>
            {procedures.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </Field>
        <Field label="Local" htmlFor="locationId" className="sm:col-span-3">
          <Select id="locationId" name="locationId" defaultValue={v.locationId ?? defaults.locationId ?? locations[0]?.id ?? ""}>
            <option value="">Sem local definido</option>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </Select>
        </Field>
        <Field label="Título (opcional)" htmlFor="title" className="sm:col-span-6">
          <Input id="title" name="title" defaultValue={v.title ?? defaults.title} maxLength={120} placeholder="Ex.: Retorno, 2ª sessão de canal" />
        </Field>
        <Field label="Observações" htmlFor="notes" className="sm:col-span-6">
          <Textarea id="notes" name="notes" rows={2} defaultValue={v.notes ?? defaults.notes} maxLength={2000} />
        </Field>
      </FormSection>
      <div className="flex justify-end gap-2">
        <LinkButton href={defaults.id ? `/agenda/${defaults.id}` : `/agenda?data=${defaults.day}`} variant="fantasma">Cancelar</LinkButton>
        <SubmitButton icon={CalendarCheck} pendingText="Salvando…">{defaults.id ? "Salvar alterações" : "Marcar consulta"}</SubmitButton>
      </div>
    </form>
  );
}
