"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { saveLocationAction } from "@/server/actions/settings";
import { Field, LinkButton, PanelHeader } from "@/components/ui";
import { Input, Select, SubmitButton } from "@/components/form";
import { FormFeedback } from "@/components/feedback";
import { useCep } from "@/components/cep";
import { UF } from "@/lib/validation";
import { formatCep, formatPhone, maskCep } from "@/lib/format";
import type { Location } from "@/generated/prisma/client";

export function LocationForm({ location, first }: { location: Location | null; first: boolean }) {
  const [state, action] = useSafeAction(saveLocationAction);
  const router = useRouter();
  useEffect(() => {
    if (state.ok) router.replace("/configuracoes/locais");
  }, [state, router]);
  const l = location;
  const cep = useCep(l ? [] : ["state"]);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  const val = (k: keyof Location, fmt?: (s: string) => string) => v[k] ?? (l?.[k] != null ? (fmt ? fmt(String(l[k])) : String(l[k])) : "");

  return (
    <form action={action} className="space-y-4" noValidate>
      <PanelHeader title={l ? "Editar local" : "Novo local"} subtitle={first ? "Este será o local padrão dos documentos." : undefined} />
      <FormFeedback state={state} />
      {l && <input type="hidden" name="id" value={l.id} />}
      <Field label="Nome do local" htmlFor="name" error={e.name} required hint="Ex.: Consultório Jardim Panorama">
        <Input id="name" name="name" defaultValue={val("name")} error={e.name} />
      </Field>
      <div className="grid grid-cols-[1fr_120px] gap-3">
        <Field label="CEP" htmlFor="zip" error={e.zip}>
          <Input id="zip" name="zip" inputMode="numeric" defaultValue={val("zip", formatCep)} error={e.zip} onInput={(ev) => {
            const el = ev.currentTarget;
            if (el.selectionStart === el.value.length) el.value = maskCep(el.value);
            void cep.onCep(el);
          }} />
        </Field>
        <Field label="UF" htmlFor="state" error={e.state} required>
          <Select id="state" name="state" defaultValue={val("state") || "SP"} error={e.state}>
            {UF.map((u) => <option key={u}>{u}</option>)}
          </Select>
        </Field>
      </div>
      <div className={cep.active ? undefined : "sr-only"}>{cep.status}</div>
      <Field label="Rua / avenida" htmlFor="street" error={e.street} required>
        <Input id="street" name="street" defaultValue={val("street")} error={e.street} />
      </Field>
      <div className="grid grid-cols-[110px_1fr] gap-3">
        <Field label="Número" htmlFor="number" error={e.number}>
          <Input id="number" name="number" defaultValue={val("number")} error={e.number} />
        </Field>
        <Field label="Complemento" htmlFor="complement" error={e.complement}>
          <Input id="complement" name="complement" defaultValue={val("complement")} placeholder="4º andar – sala 413" error={e.complement} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Bairro" htmlFor="district" error={e.district}>
          <Input id="district" name="district" defaultValue={val("district")} error={e.district} />
        </Field>
        <Field label="Cidade" htmlFor="city" error={e.city} required>
          <Input id="city" name="city" defaultValue={val("city")} error={e.city} />
        </Field>
      </div>
      <Field label="Telefone do local" htmlFor="phone" error={e.phone}>
        <Input id="phone" name="phone" inputMode="tel" defaultValue={val("phone", formatPhone)} error={e.phone} />
      </Field>
      {!first && (
        <label className="flex items-center gap-2 text-corpo text-tinta-2">
          <input type="checkbox" name="isDefault" value="1" defaultChecked={l?.isDefault} className="accent-[var(--acao)]" /> Usar como local padrão nos documentos
        </label>
      )}
      <div className="flex justify-end gap-2 pt-2">
        {!first && <LinkButton href="/configuracoes/locais" variant="fantasma">Cancelar</LinkButton>}
        <SubmitButton icon={Save}>Salvar local</SubmitButton>
      </div>
    </form>
  );
}
