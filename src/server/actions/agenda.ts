"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/server/auth";
import { audit } from "@/server/audit";
import { professionalFor } from "@/server/documents";
import { formValues, zodFieldErrors, type ActionState } from "@/lib/action";
import { NEXT_STATUS, isMovable, WEEKDAY_KEYS, dateToLocal, fmtMinutes, isDay, localToDate, toMinutes, type ApptStatus } from "@/lib/agenda";
import { hoursFor } from "@/lib/hours";

const apptSchema = z
  .object({
    id: z.string().optional(),
    patientId: z.string().min(1, { error: "Escolha o paciente." }),
    procedureId: z.string().optional(),
    locationId: z.string().optional(),
    treatmentPlanId: z.string().optional(),
    day: z.string().refine(isDay, { error: "Data inválida." }),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Horário inválido." }),
    duration: z.coerce.number().int().min(5, { error: "Mínimo de 5 minutos." }).max(600, { error: "Máximo de 10 horas." }),
    title: z.string().trim().max(120).optional(),
    notes: z.string().trim().max(2000).optional(),
    isFitIn: z.boolean(),
  });

type Prof = NonNullable<Awaited<ReturnType<typeof professionalFor>>>;

/** Por que o horário não pode ser usado (conflito, bloqueio, fora do expediente) ou null. Vale para o formulário e para o arrastar. */
async function slotProblem(clinicId: string, professional: Prof, slot: { id?: string; startAt: Date; endAt: Date; isFitIn: boolean }): Promise<string | null> {
  const { id, startAt, endAt, isFitIn } = slot;
  const [clash, block] = await Promise.all([
    db.appointment.findFirst({
      where: {
        clinicId,
        professionalId: professional.id,
        id: id ? { not: id } : undefined,
        status: { notIn: ["CANCELLED", "NO_SHOW"] },
        startAt: { lt: endAt },
        endAt: { gt: startAt },
      },
      include: { patient: { select: { fullName: true } } },
    }),
    db.scheduleBlock.findFirst({ where: { clinicId, OR: [{ professionalId: professional.id }, { professionalId: null }], startAt: { lt: endAt }, endAt: { gt: startAt } } }),
  ]);
  if (block) return `Horário bloqueado${block.reason ? ` (${block.reason})` : ""}. Escolha outro horário ou remova o bloqueio.`;
  if (clash && !isFitIn) {
    return `Conflito com ${clash.patient.fullName}, ${fmtMinutes(dateToLocal(clash.startAt).minutes)}–${fmtMinutes(dateToLocal(clash.endAt).minutes)}. Para marcar mesmo assim, marque como encaixe.`;
  }
  // Fora do expediente só como encaixe
  const local = dateToLocal(startAt);
  const hours = hoursFor(professional.workingHours)[WEEKDAY_KEYS[local.weekday]];
  const s = local.minutes;
  const e = s + (endAt.getTime() - startAt.getTime()) / 60_000;
  const outside = !hours.active || s < toMinutes(hours.start) || e > toMinutes(hours.end) || (hours.breakStart && hours.breakEnd && s < toMinutes(hours.breakEnd) && e > toMinutes(hours.breakStart));
  if (outside && !isFitIn) return "Fora do horário de atendimento configurado (ou no intervalo). Para marcar mesmo assim, marque como encaixe.";
  return null;
}

/** Quem já chegou e foi remarcado para outro dia volta a ser uma consulta agendada. */
const arrivalReset = (a: { status: string; startAt: Date }, startAt: Date) =>
  a.status === "WAITING" && dateToLocal(a.startAt).day !== dateToLocal(startAt).day ? ({ status: "SCHEDULED", arrivedAt: null, confirmedAt: null } as const) : {};

export async function saveAppointmentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("schedule.write");
  const raw = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string" && v !== "")) as Record<string, string>;
  const parsed = apptSchema.safeParse({ ...raw, isFitIn: form.get("isFitIn") === "on" });
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const d = parsed.data;
  const values = formValues(form);

  const patient = await db.patient.findFirst({ where: { id: d.patientId, clinicId: user.clinicId }, select: { id: true, fullName: true, status: true } });
  if (!patient) return { error: "Paciente não encontrado.", values };
  const professional = await professionalFor(user);
  if (!professional) return { error: "Cadastre os dados profissionais em Configurações antes de usar a agenda.", values };
  const [procedure, location, plan] = await Promise.all([
    d.procedureId ? db.procedure.findFirst({ where: { id: d.procedureId, clinicId: user.clinicId } }) : null,
    d.locationId ? db.location.findFirst({ where: { id: d.locationId, clinicId: user.clinicId } }) : null,
    d.treatmentPlanId ? db.treatmentPlan.findFirst({ where: { id: d.treatmentPlanId, clinicId: user.clinicId, patientId: d.patientId } }) : null,
  ]);
  if (d.procedureId && !procedure) return { error: "Procedimento inválido.", values };
  if (d.locationId && !location) return { error: "Local inválido.", values };

  const startAt = localToDate(d.day, d.time);
  const endAt = new Date(startAt.getTime() + d.duration * 60_000);
  if (dateToLocal(endAt).day !== d.day) return { error: "A consulta precisa terminar no mesmo dia.", fieldErrors: { duration: "Termina depois da meia-noite." }, values };

  const existing = d.id ? await db.appointment.findFirst({ where: { id: d.id, clinicId: user.clinicId } }) : null;
  if (d.id && !existing) return { error: "Consulta não encontrada.", values };
  if (existing && ["COMPLETED", "CANCELLED", "NO_SHOW"].includes(existing.status)) return { error: "Consultas concluídas, canceladas ou com falta não podem ser remarcadas. Crie uma nova.", values };

  const problem = await slotProblem(user.clinicId, professional, { id: d.id, startAt, endAt, isFitIn: d.isFitIn });
  if (problem) return { error: problem, values };

  const data = {
    patientId: patient.id,
    professionalId: professional.id,
    procedureId: procedure?.id ?? null,
    locationId: location?.id ?? null,
    treatmentPlanId: plan?.id ?? null,
    startAt,
    endAt,
    isFitIn: d.isFitIn,
    title: d.title ?? null,
    notes: d.notes ?? null,
  };
  let id = d.id;
  await db.$transaction(async (tx) => {
    if (existing) {
      await tx.appointment.update({ where: { id: existing.id }, data: { ...data, ...arrivalReset(existing, startAt) } });
      const moved = existing.startAt.getTime() !== startAt.getTime() || existing.endAt.getTime() !== endAt.getTime();
      await audit(user, moved ? "appointment.reschedule" : "appointment.update", "Appointment", existing.id, { before: { startAt: existing.startAt, endAt: existing.endAt }, after: { startAt, endAt } }, tx);
    } else {
      const a = await tx.appointment.create({ data: { ...data, clinicId: user.clinicId, createdById: user.id } });
      id = a.id;
      await audit(user, "appointment.create", "Appointment", a.id, { after: { patientId: patient.id, startAt, endAt } }, tx);
      // Paciente que era só contato passa a ativo ao marcar a primeira consulta
      if (patient.status === "LEAD") await tx.patient.update({ where: { id: patient.id }, data: { status: "ACTIVE" } });
    }
  });
  revalidatePath("/agenda");
  redirect(`/agenda/${id}?salvo=1`);
}

const statusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["SCHEDULED", "CONFIRMED", "WAITING", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"]),
  reason: z.string().trim().max(500).optional(),
});

export async function setAppointmentStatusAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("schedule.write");
  const parsed = statusSchema.safeParse({ id: form.get("id"), status: form.get("status"), reason: (form.get("reason") as string) || undefined });
  if (!parsed.success) return { error: "Pedido inválido." };
  const { id, status, reason } = parsed.data;
  const a = await db.appointment.findFirst({ where: { id, clinicId: user.clinicId } });
  if (!a) return { error: "Consulta não encontrada." };
  if (!NEXT_STATUS[a.status as ApptStatus].includes(status)) return { error: "Essa mudança de situação não é permitida." };
  if (status === "CANCELLED" && (!reason || reason.length < 3)) return { error: "Informe o motivo do cancelamento.", fieldErrors: { reason: "Informe o motivo." } };
  const now = new Date();
  await db.$transaction(async (tx) => {
    await tx.appointment.update({
      where: { id },
      data: {
        status,
        confirmedAt: status === "CONFIRMED" ? (a.confirmedAt ?? now) : status === "SCHEDULED" ? null : undefined,
        // Voltar de "em atendimento" mantém a hora de chegada original
        arrivedAt: status === "WAITING" ? (a.arrivedAt ?? now) : status === "CONFIRMED" || status === "SCHEDULED" ? null : undefined,
        cancelledAt: status === "CANCELLED" ? now : status === "SCHEDULED" ? null : undefined,
        cancelReason: status === "CANCELLED" ? reason : status === "SCHEDULED" ? null : undefined,
      },
    });
    await audit(user, `appointment.status`, "Appointment", id, { before: { status: a.status }, after: { status, reason } }, tx);
  });
  revalidatePath(`/agenda/${id}`);
  revalidatePath("/agenda");
  revalidatePath("/");
  return { ok: true, message: status === "WAITING" && a.status !== "IN_PROGRESS" ? "Chegada registrada." : "Situação atualizada." };
}

/** Remarca arrastando na agenda: mesma duração, mesmas regras do formulário. */
export async function moveAppointmentAction(id: string, day: string, time: string): Promise<ActionState> {
  const user = await requireUser("schedule.write");
  if (typeof id !== "string" || !isDay(day) || typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: "Horário inválido." };
  const a = await db.appointment.findFirst({ where: { id, clinicId: user.clinicId } });
  if (!a) return { error: "Consulta não encontrada." };
  if (!isMovable(a.status as ApptStatus)) return { error: "Só dá para remarcar consultas que ainda não começaram." };
  // Horários de quem vai atender a consulta, não de quem está remarcando
  const professional = await professionalFor(user, a.professionalId);
  if (!professional) return { error: "Cadastre os dados profissionais em Configurações antes de usar a agenda." };
  const startAt = localToDate(day, time);
  const endAt = new Date(startAt.getTime() + (a.endAt.getTime() - a.startAt.getTime()));
  if (dateToLocal(endAt).day !== day) return { error: "A consulta precisa terminar no mesmo dia." };
  const problem = await slotProblem(user.clinicId, professional, { id, startAt, endAt, isFitIn: a.isFitIn });
  if (problem) return { error: problem };
  await db.$transaction(async (tx) => {
    await tx.appointment.update({ where: { id }, data: { startAt, endAt, ...arrivalReset(a, startAt) } });
    await audit(user, "appointment.reschedule", "Appointment", id, { before: { startAt: a.startAt, endAt: a.endAt }, after: { startAt, endAt } }, tx);
  });
  revalidatePath("/agenda");
  revalidatePath("/");
  return { ok: true, message: "Consulta remarcada." };
}

const blockSchema = z.object({
  day: z.string().refine(isDay, { error: "Data inválida." }),
  start: z.string().regex(/^\d{2}:\d{2}$/, { error: "Horário inválido." }),
  end: z.string().regex(/^\d{2}:\d{2}$/, { error: "Horário inválido." }),
  reason: z.string().trim().max(200).optional(),
});

export async function createBlockAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("schedule.write");
  const parsed = blockSchema.safeParse({ day: form.get("day"), start: form.get("start"), end: form.get("end"), reason: (form.get("reason") as string) || undefined });
  if (!parsed.success) return { error: "Confira os campos.", fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const { day, start, end, reason } = parsed.data;
  if (toMinutes(end) <= toMinutes(start)) return { error: "O fim precisa ser depois do início.", fieldErrors: { end: "Depois do início." }, values: formValues(form) };
  const professional = await professionalFor(user);
  const startAt = localToDate(day, start);
  const endAt = localToDate(day, end);
  const overlapping = await db.appointment.count({ where: { clinicId: user.clinicId, status: { notIn: ["CANCELLED", "NO_SHOW"] }, startAt: { lt: endAt }, endAt: { gt: startAt } } });
  const b = await db.scheduleBlock.create({ data: { clinicId: user.clinicId, professionalId: professional?.id ?? null, startAt, endAt, reason: reason ?? null } });
  await audit(user, "block.create", "ScheduleBlock", b.id, { after: { startAt, endAt, reason } });
  revalidatePath("/agenda");
  return {
    ok: true,
    message: overlapping ? `Horário bloqueado. Atenção: ${overlapping === 1 ? "1 consulta já marcada nesse intervalo continua" : `${overlapping} consultas já marcadas nesse intervalo continuam`} na agenda.` : "Horário bloqueado.",
  };
}

export async function deleteBlockAction(form: FormData) {
  const user = await requireUser("schedule.write");
  const id = String(form.get("id") ?? "");
  const b = await db.scheduleBlock.findFirst({ where: { id, clinicId: user.clinicId } });
  if (!b) return;
  await db.$transaction(async (tx) => {
    await tx.scheduleBlock.delete({ where: { id } });
    await audit(user, "block.delete", "ScheduleBlock", id, { before: { startAt: b.startAt, endAt: b.endAt, reason: b.reason } }, tx);
  });
  revalidatePath("/agenda");
}
