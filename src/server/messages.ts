import "server-only";
import { db } from "@/lib/db";
import { audit } from "@/server/audit";
import { professionalFor } from "@/server/documents";
import type { CurrentUser } from "@/server/auth";
import { dateToLocal, fillMessage } from "@/lib/agenda";
import { formatPhone } from "@/lib/format";
import { needsAppointment, whatsappNumber } from "@/lib/messages";

// Ponto único por onde passam as mensagens ao paciente. Hoje ele monta o texto e abre o WhatsApp
// para a profissional revisar e enviar. Uma integração com a WhatsApp Business API entraria aqui,
// gravando Communication com status SENT ou FAILED, e só com autorização e configuração da profissional.

export type MessageError = "modelo" | "telefone" | "revogado" | "paciente";
export const MESSAGE_ERROR: Record<MessageError, string> = {
  modelo: "Este modelo de mensagem está desativado ou precisa dos dados de uma consulta.",
  telefone: "O paciente não tem um número de WhatsApp válido no cadastro.",
  revogado: "O paciente revogou o consentimento para mensagens por WhatsApp. Fale por outro canal.",
  paciente: "Paciente não encontrado.",
};

/** Vale o registro mais recente: só bloqueia se o paciente revogou e não voltou a autorizar. */
export async function whatsappRevoked(patientId: string) {
  const last = await db.consent.findFirst({ where: { patientId, purpose: { contains: "whatsapp", mode: "insensitive" } }, orderBy: { grantedAt: "desc" }, select: { revokedAt: true } });
  return !!last?.revokedAt;
}

export async function prepareWhatsApp(user: CurrentUser, input: { patientId: string; templateKey: string; appointmentId?: string }): Promise<{ url: string } | { error: MessageError }> {
  const [patient, tpl, appointment] = await Promise.all([
    db.patient.findFirst({ where: { id: input.patientId, clinicId: user.clinicId }, select: { id: true, fullName: true, socialName: true, whatsapp: true, phone: true } }),
    db.messageTemplate.findFirst({ where: { clinicId: user.clinicId, key: input.templateKey, active: true } }),
    input.appointmentId ? db.appointment.findFirst({ where: { id: input.appointmentId, clinicId: user.clinicId, patientId: input.patientId }, include: { location: true, professional: true } }) : null,
  ]);
  if (!patient) return { error: "paciente" };
  if (!tpl || (needsAppointment(tpl.body) && !appointment)) return { error: "modelo" };
  const phone = whatsappNumber(patient.whatsapp, patient.phone);
  if (!phone) return { error: "telefone" };
  if (await whatsappRevoked(patient.id)) return { error: "revogado" };

  const name = patient.socialName ?? patient.fullName;
  const map: Record<string, string> = {
    "paciente.primeiroNome": name.split(" ")[0],
    "paciente.nome": name,
    "profissional.nome": appointment?.professional?.displayName ?? (await professionalFor(user))?.displayName ?? "",
  };
  if (appointment) {
    const local = dateToLocal(appointment.startAt);
    const l = appointment.location;
    map["consulta.data"] = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "long", day: "2-digit", month: "2-digit" }).format(new Date(`${local.day}T12:00:00Z`));
    map["consulta.hora"] = local.time;
    map["consulta.local"] = l ? `${l.street}${l.number ? `, ${l.number}` : ""}` : "nosso consultório";
  }
  const text = fillMessage(tpl.body, map);
  await db.$transaction(async (tx) => {
    const c = await tx.communication.create({ data: { clinicId: user.clinicId, patientId: patient.id, channel: "WHATSAPP", subject: tpl.name, body: text, status: "LOGGED", createdById: user.id } });
    await audit(user, "message.prepare", appointment ? "Appointment" : "Communication", appointment?.id ?? c.id, { after: { template: tpl.key, to: formatPhone(phone) } }, tx);
  });
  return { url: `https://wa.me/55${phone}?text=${encodeURIComponent(text)}` };
}
