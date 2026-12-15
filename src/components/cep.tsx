"use client";

import { useRef, useState } from "react";
import { onlyDigits } from "@/lib/format";

type Address = { street: string; district: string; city: string; state: string };
type Field = keyof Address;
const FIELDS: Field[] = ["street", "district", "city", "state"];

/**
 * Busca o endereço quando o CEP fica completo. Só preenche campo vazio ou que ela mesma preencheu antes;
 * o que foi escrito à mão só muda se a pessoa pedir. `soft` são campos com valor inicial que pode ser trocado.
 */
export function useCep(soft: Field[] = []) {
  const form = useRef<HTMLFormElement | null>(null);
  const last = useRef("");
  const filled = useRef<Partial<Address>>({});
  const [msg, setMsg] = useState("");
  const [offer, setOffer] = useState<Address | null>(null);

  const input = (f: Field) => form.current?.elements.namedItem(f) as HTMLInputElement | HTMLSelectElement | null;
  const apply = (a: Address, all: boolean) => {
    let kept = false;
    for (const f of FIELDS) {
      const el = input(f);
      if (!el || !a[f] || el.value === a[f]) continue;
      if (all || !el.value || el.value === filled.current[f] || (soft.includes(f) && filled.current[f] === undefined)) {
        el.value = a[f];
        filled.current[f] = a[f];
      } else kept = true;
    }
    setOffer(kept ? a : null);
    setMsg(kept ? `Este CEP é de ${[a.street, a.district, `${a.city} – ${a.state}`].filter(Boolean).join(", ")}. O que já estava escrito foi mantido.` : a.street ? "Endereço preenchido. Falta o número." : "Cidade preenchida. Este CEP não tem rua definida.");
  };

  const onCep = async (el: HTMLInputElement) => {
    const cep = onlyDigits(el.value);
    if (cep.length !== 8) {
      last.current = "";
      setMsg("");
      setOffer(null);
      return;
    }
    if (cep === last.current) return;
    last.current = cep;
    form.current = el.form;
    setOffer(null);
    setMsg("Buscando o endereço…");
    try {
      const res = await fetch(`/api/cep?cep=${cep}`);
      const j = await res.json();
      if (last.current !== cep) return; // já digitou outro
      if (res.ok) apply(j as Address, false);
      else setMsg(j.error ?? "Não deu para consultar o CEP agora. Preencha à mão.");
    } catch {
      if (last.current === cep) setMsg("Não deu para consultar o CEP agora. Preencha à mão.");
    }
  };

  const status = (
    <div role="status" className="text-apoio text-tinta-2">
      {msg}
      {offer && <button type="button" onClick={() => apply(offer, true)} className="ml-2 min-h-8 pointer-coarse:min-h-11 font-medium text-marca underline">Usar o endereço do CEP</button>}
    </div>
  );
  return { onCep, status, active: !!msg };
}
