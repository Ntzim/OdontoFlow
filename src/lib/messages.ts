// Mensagens ao paciente: marcadores aceitos e canais de contato.

export const MESSAGE_MARKERS = [
  { key: "paciente.primeiroNome", label: "Primeiro nome", sample: "Maria" },
  { key: "paciente.nome", label: "Nome completo", sample: "Maria Souza" },
  { key: "profissional.nome", label: "Nome da profissional", sample: "Dra. Ana" },
  { key: "consulta.data", label: "Data da consulta", sample: "terça-feira, 15/12" },
  { key: "consulta.hora", label: "Horário da consulta", sample: "09:00" },
  { key: "consulta.local", label: "Endereço da consulta", sample: "Rua Exemplo, 100" },
] as const;

/** Modelos com dados de consulta só podem sair da tela da consulta. */
export const needsAppointment = (body: string) => /\{\{\s*consulta\./.test(body);

export function unknownMarkers(body: string) {
  return [...body.matchAll(/\{\{\s*([^}]*?)\s*\}\}/g)].map((m) => m[1]).filter((k) => !MESSAGE_MARKERS.some((x) => x.key === k));
}

export const CHANNELS = [
  { key: "WHATSAPP", label: "WhatsApp" },
  { key: "PHONE", label: "Telefone" },
  { key: "EMAIL", label: "E-mail" },
  { key: "IN_PERSON", label: "Presencial" },
] as const;
export const CHANNEL_LABEL = Object.fromEntries(CHANNELS.map((c) => [c.key, c.label])) as Record<string, string>;

/** Número com DDD para o wa.me, sem o 55; null se não houver número válido. */
export function whatsappNumber(...candidates: (string | null | undefined)[]) {
  for (const c of candidates) {
    const d = (c ?? "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
    if (d.length === 10 || d.length === 11) return d;
  }
  return null;
}
