"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/server/auth";
import { audit } from "@/server/audit";
import { parseMoney } from "@/server/document-issue";
import { formValues, zodFieldErrors, type ActionState } from "@/lib/action";
import { formatMoney, parseDateOnly } from "@/lib/format";
import { isDay, localToDate, todayLocal } from "@/lib/agenda";
import { isExpenseCategory, isPaymentMethod, receivableBalance, round2, statusFromPayments } from "@/lib/finance";
import { addMonthsIso, splitInstallments } from "@/lib/treatment";
import type { Prisma } from "@/generated/prisma/client";

type Tx = Prisma.TransactionClient;
const text = (max: number) => z.string().trim().max(max, { error: `Máximo de ${max} caracteres.` }).optional();
const money = (label: string) =>
  z.string({ error: `Informe ${label}.` }).trim().min(1, { error: `Informe ${label}.` }).transform((v, ctx) => {
    const n = parseMoney(v);
    if (n == null || Number.isNaN(n)) {
      ctx.addIssue({ code: "custom", message: "Valor inválido. Use o formato 1.250,00." });
      return z.NEVER;
    }
    return n;
  });
const day = z.string().refine(isDay, { error: "Data inválida." });

/** Pagamento registrado ao meio-dia do dia escolhido (ou agora, se for hoje), no fuso de São Paulo. */
function paidAtFor(d: string) {
  return d === todayLocal() ? new Date() : localToDate(d, "12:00");
}

const lockReceivable = (tx: Tx, id: string) => tx.$queryRaw`SELECT id FROM "Receivable" WHERE id = ${id} FOR UPDATE`;

async function syncStatus(tx: Tx, receivableId: string) {
  const r = await tx.receivable.findUniqueOrThrow({ where: { id: receivableId }, include: { payments: { select: { amount: true, cancelledAt: true } } } });
  const { due, paid } = receivableBalance(r);
  const status = statusFromPayments(r.status, due, paid);
  if (status !== r.status) await tx.receivable.update({ where: { id: r.id }, data: { status } });
  return status;
}

function refresh(patientId?: string) {
  revalidatePath("/financeiro", "layout");
  revalidatePath("/");
  if (patientId) revalidatePath(`/pacientes/${patientId}`, "layout");
}

// ─── Contas a receber ─────────────────────────────────────────────────────

const receivableSchema = z.object({
  patientId: z.string({ error: "Escolha o paciente." }).min(1, { error: "Escolha o paciente." }),
  description: z.string({ error: "Descreva a cobrança." }).trim().min(2, { error: "Descreva a cobrança." }).max(200),
  amount: money("o valor"),
  dueDate: day,
  installments: z.coerce.number().int().min(1).max(36, { error: "Máximo 36 parcelas." }),
  notes: text(1000),
  receivedNow: z.boolean(),
  method: z.string().optional(),
});

export async function createReceivableAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("finance.write");
  const values = formValues(form);
  const raw = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string" && v !== "")) as Record<string, string>;
  const parsed = receivableSchema.safeParse({ ...raw, installments: raw.installments ?? 1, receivedNow: form.get("receivedNow") === "on" });
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error), values };
  const d = parsed.data;
  if (d.amount <= 0) return { error: "O valor precisa ser maior que zero.", fieldErrors: { amount: "Maior que zero." }, values };
  if (d.receivedNow && !isPaymentMethod(d.method)) return { error: "Escolha a forma de pagamento.", fieldErrors: { method: "Obrigatório." }, values };
  if (d.receivedNow && d.installments > 1) return { error: "Recebimento na hora só para cobrança à vista (1 parcela).", fieldErrors: { installments: "Use 1 parcela." }, values };
  if (d.receivedNow && d.dueDate > todayLocal()) return { error: "A data do recebimento não pode ser no futuro.", fieldErrors: { dueDate: "Data futura." }, values };
  const patient = await db.patient.findFirst({ where: { id: d.patientId, clinicId: user.clinicId }, select: { id: true } });
  if (!patient) return { error: "Paciente não encontrado.", values };

  const amounts = splitInstallments(d.amount, d.installments);
  let firstId = "";
  await db.$transaction(async (tx) => {
    for (const [i, a] of amounts.entries()) {
      const r = await tx.receivable.create({
        data: {
          clinicId: user.clinicId,
          patientId: patient.id,
          description: d.installments > 1 ? `${d.description} – parcela ${i + 1}/${d.installments}` : d.description,
          amount: a,
          dueDate: parseDateOnly(addMonthsIso(d.dueDate, i))!,
          installment: i + 1,
          installmentsTotal: d.installments,
          notes: d.notes || null,
          createdById: user.id,
        },
      });
      if (!firstId) firstId = r.id;
      await audit(user, "receivable.create", "Receivable", r.id, { after: { patientId: patient.id, description: r.description, amount: a, dueDate: r.dueDate } }, tx);
    }
    if (d.receivedNow && isPaymentMethod(d.method)) {
      const p = await tx.payment.create({
        data: { clinicId: user.clinicId, patientId: patient.id, receivableId: firstId, amount: d.amount, method: d.method, paidAt: paidAtFor(d.dueDate), createdById: user.id },
      });
      await syncStatus(tx, firstId);
      await audit(user, "payment.create", "Payment", p.id, { after: { receivableId: firstId, amount: d.amount, method: d.method } }, tx);
    }
  });
  refresh(patient.id);
  redirect(d.installments > 1 ? `/financeiro/receber?paciente=${patient.id}&ok=criada` : `/financeiro/receber/${firstId}?ok=${d.receivedNow ? "pago" : "criada"}`);
}

const editSchema = z.object({
  id: z.string().min(1),
  description: z.string().trim().min(2, { error: "Descreva a cobrança." }).max(200),
  amount: money("o valor"),
  discount: z.string().trim().optional().transform((v) => v || "0").pipe(money("o desconto")),
  dueDate: day,
  notes: text(1000),
});

export async function updateReceivableAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("finance.write");
  const values = formValues(form);
  const parsed = editSchema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error), values };
  const d = parsed.data;
  if (d.amount <= 0) return { error: "O valor precisa ser maior que zero.", fieldErrors: { amount: "Maior que zero." }, values };
  if (d.discount < 0 || d.discount >= d.amount) return { error: "O desconto precisa ser menor que o valor. Para abrir mão de tudo, cancele a cobrança.", fieldErrors: { discount: "Maior que o permitido." }, values };
  const data = { description: d.description, amount: d.amount, discount: d.discount, dueDate: parseDateOnly(d.dueDate)!, notes: d.notes || null };
  // Trava a conta: um pagamento simultâneo não pode deixar o valor abaixo do que já foi pago
  const result = await db.$transaction(async (tx) => {
    await lockReceivable(tx, d.id);
    const r = await tx.receivable.findFirst({ where: { id: d.id, clinicId: user.clinicId }, include: { payments: { select: { amount: true, cancelledAt: true } } } });
    if (!r) return { error: "Conta não encontrada." };
    if (r.status === "CANCELLED") return { error: "Conta cancelada não pode ser alterada." };
    const { paid } = receivableBalance(r);
    if (round2(d.amount - d.discount) < paid) return { error: `O valor com desconto não pode ficar abaixo do que já foi pago (${formatMoney(paid)}).`, field: d.discount > Number(r.discount) ? "discount" : "amount" };
    await tx.receivable.update({ where: { id: r.id }, data });
    await syncStatus(tx, r.id);
    await audit(user, "receivable.update", "Receivable", r.id, { before: { description: r.description, amount: r.amount, discount: r.discount, dueDate: r.dueDate, notes: r.notes }, after: data }, tx);
    return { patientId: r.patientId };
  });
  if (result.error) return { error: result.error, fieldErrors: result.field ? { [result.field]: "Abaixo do que já foi pago." } : undefined, values };
  refresh(result.patientId);
  return { ok: true, message: "Conta atualizada." };
}

const reasonSchema = z.object({ id: z.string().min(1), reason: z.string().trim().min(5, { error: "Explique o motivo (mínimo 5 caracteres)." }).max(500) });

export async function cancelReceivableAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("finance.write");
  const parsed = reasonSchema.safeParse({ id: form.get("id"), reason: form.get("reason") });
  if (!parsed.success) return { error: "Confira os campos.", fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const r = await db.receivable.findFirst({ where: { id: parsed.data.id, clinicId: user.clinicId }, include: { payments: { where: { cancelledAt: null }, select: { id: true } } } });
  if (!r) return { error: "Conta não encontrada." };
  if (r.status === "CANCELLED") return { error: "Esta conta já está cancelada." };
  if (r.payments.length) return { error: "Há pagamentos registrados nesta conta. Estorne-os antes de cancelar." };
  await db.$transaction(async (tx) => {
    await lockReceivable(tx, r.id);
    if (await tx.payment.count({ where: { receivableId: r.id, cancelledAt: null } })) throw new Error("Pagamento registrado durante o cancelamento.");
    await tx.receivable.update({ where: { id: r.id }, data: { status: "CANCELLED", notes: [r.notes, `Cancelada: ${parsed.data.reason}`].filter(Boolean).join("\n") } });
    await audit(user, "receivable.cancel", "Receivable", r.id, { before: { status: r.status }, after: { status: "CANCELLED", reason: parsed.data.reason } }, tx);
  });
  refresh(r.patientId);
  redirect(`/financeiro/receber/${r.id}?ok=cancelada`);
}

// ─── Pagamentos ───────────────────────────────────────────────────────────

const paymentSchema = z.object({ receivableId: z.string().min(1), amount: money("o valor recebido"), method: z.string().refine(isPaymentMethod, { error: "Escolha a forma de pagamento." }), paidOn: day, notes: text(500) });

export async function registerPaymentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("finance.write");
  const values = formValues(form);
  const parsed = paymentSchema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error), values };
  const d = parsed.data;
  if (d.amount <= 0) return { error: "O valor precisa ser maior que zero.", fieldErrors: { amount: "Maior que zero." }, values };
  if (d.paidOn > todayLocal()) return { error: "A data do pagamento não pode ser no futuro.", fieldErrors: { paidOn: "Data futura." }, values };
  // Trava a conta durante a operação: dois cliques (ou duas pessoas) não lançam o mesmo saldo duas vezes
  return db.$transaction(async (tx): Promise<ActionState> => {
    await lockReceivable(tx, d.receivableId);
    const r = await tx.receivable.findFirst({ where: { id: d.receivableId, clinicId: user.clinicId }, include: { payments: { select: { amount: true, cancelledAt: true } } } });
    if (!r) return { error: "Conta não encontrada.", values };
    if (r.status === "CANCELLED") return { error: "Conta cancelada: não recebe pagamentos.", values };
    const { balance } = receivableBalance(r);
    if (d.amount > balance + 0.004) return { error: `O valor passa do saldo em aberto (${formatMoney(balance)}).`, fieldErrors: { amount: `Máximo ${formatMoney(balance)}.` }, values };
    const p = await tx.payment.create({
      data: { clinicId: user.clinicId, patientId: r.patientId, receivableId: r.id, amount: d.amount, method: d.method as never, paidAt: paidAtFor(d.paidOn), notes: d.notes || null, createdById: user.id },
    });
    const status = await syncStatus(tx, r.id);
    await audit(user, "payment.create", "Payment", p.id, { after: { receivableId: r.id, amount: d.amount, method: d.method, paidOn: d.paidOn } }, tx);
    refresh(r.patientId);
    return { ok: true, message: status === "PAID" ? `Pagamento de ${formatMoney(d.amount)} registrado. Conta quitada.` : `Pagamento de ${formatMoney(d.amount)} registrado. Saldo: ${formatMoney(round2(balance - d.amount))}.` };
  });
}

export async function reversePaymentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("finance.write");
  const parsed = reasonSchema.safeParse({ id: form.get("id"), reason: form.get("reason") });
  if (!parsed.success) return { error: "Confira os campos.", fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const p = await db.payment.findFirst({ where: { id: parsed.data.id, clinicId: user.clinicId } });
  if (!p) return { error: "Pagamento não encontrado." };
  if (p.cancelledAt) return { error: "Este pagamento já foi estornado." };
  await db.$transaction(async (tx) => {
    // estorno não apaga: o registro fica, marcado com data e motivo
    await tx.payment.update({ where: { id: p.id }, data: { cancelledAt: new Date(), cancelReason: parsed.data.reason } });
    if (p.receivableId) await syncStatus(tx, p.receivableId);
    await audit(user, "payment.reverse", "Payment", p.id, { before: { amount: p.amount, method: p.method, paidAt: p.paidAt }, after: { reversed: true, reason: parsed.data.reason } }, tx);
  });
  refresh(p.patientId);
  return { ok: true, message: `Pagamento de ${formatMoney(p.amount)} estornado. O registro continua no histórico.` };
}

// ─── Despesas ─────────────────────────────────────────────────────────────

const expenseSchema = z.object({
  category: z.string().refine(isExpenseCategory, { error: "Escolha a categoria." }),
  description: z.string({ error: "Descreva a despesa." }).trim().min(2, { error: "Descreva a despesa." }).max(200),
  supplier: text(120),
  amount: money("o valor"),
  dueDate: day,
  paid: z.boolean(),
  method: z.string().optional(),
  paidOn: z.string().optional(),
  notes: text(1000),
});

export async function createExpenseAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("finance.write");
  const values = formValues(form);
  const raw = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string" && v !== "")) as Record<string, string>;
  const parsed = expenseSchema.safeParse({ ...raw, paid: form.get("paid") === "on" });
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error), values };
  const d = parsed.data;
  if (d.amount <= 0) return { error: "O valor precisa ser maior que zero.", fieldErrors: { amount: "Maior que zero." }, values };
  if (d.paid) {
    if (!isPaymentMethod(d.method)) return { error: "Escolha a forma de pagamento.", fieldErrors: { method: "Obrigatório." }, values };
    if (!d.paidOn || !isDay(d.paidOn)) return { error: "Informe a data do pagamento.", fieldErrors: { paidOn: "Obrigatório." }, values };
    if (d.paidOn > todayLocal()) return { error: "A data do pagamento não pode ser no futuro.", fieldErrors: { paidOn: "Data futura." }, values };
  }
  const data = {
    clinicId: user.clinicId,
    category: d.category as never,
    description: d.description,
    supplier: d.supplier || null,
    amount: d.amount,
    dueDate: parseDateOnly(d.dueDate)!,
    paidAt: d.paid && d.paidOn ? paidAtFor(d.paidOn) : null,
    method: d.paid && isPaymentMethod(d.method) ? d.method : null,
    notes: d.notes || null,
    createdById: user.id,
  };
  await db.$transaction(async (tx) => {
    const e = await tx.expense.create({ data });
    await audit(user, "expense.create", "Expense", e.id, { after: { category: d.category, description: d.description, amount: d.amount, dueDate: d.dueDate, paid: d.paid } }, tx);
  });
  refresh();
  return { ok: true, message: `Despesa de ${formatMoney(d.amount)} lançada${d.paid ? " como paga" : ""}.` };
}

const payExpenseSchema = z.object({ id: z.string().min(1), method: z.string().refine(isPaymentMethod, { error: "Escolha a forma de pagamento." }), paidOn: day });

export async function payExpenseAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("finance.write");
  const parsed = payExpenseSchema.safeParse({ id: form.get("id"), method: form.get("method"), paidOn: form.get("paidOn") });
  if (!parsed.success) return { error: "Confira a forma e a data do pagamento.", fieldErrors: zodFieldErrors(parsed.error) };
  if (parsed.data.paidOn > todayLocal()) return { error: "A data do pagamento não pode ser no futuro." };
  const e = await db.expense.findFirst({ where: { id: parsed.data.id, clinicId: user.clinicId } });
  if (!e) return { error: "Despesa não encontrada." };
  if (e.paidAt) return { error: "Esta despesa já está paga." };
  const data = { paidAt: paidAtFor(parsed.data.paidOn), method: parsed.data.method as never };
  await db.$transaction(async (tx) => {
    await tx.expense.update({ where: { id: e.id }, data });
    await audit(user, "expense.pay", "Expense", e.id, { after: { method: parsed.data.method, paidOn: parsed.data.paidOn } }, tx);
  });
  refresh();
  return { ok: true, message: `Despesa “${e.description}” marcada como paga.` };
}

export async function deleteExpenseAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("finance.write");
  const parsed = reasonSchema.safeParse({ id: form.get("id"), reason: form.get("reason") });
  if (!parsed.success) return { error: "Explique o motivo da exclusão (mínimo 5 caracteres).", fieldErrors: zodFieldErrors(parsed.error) };
  const e = await db.expense.findFirst({ where: { id: parsed.data.id, clinicId: user.clinicId } });
  if (!e) return { error: "Despesa não encontrada." };
  await db.$transaction(async (tx) => {
    await tx.expense.delete({ where: { id: e.id } });
    // o registro completo fica guardado na auditoria
    await audit(user, "expense.delete", "Expense", e.id, { before: e, after: { reason: parsed.data.reason } }, tx);
  });
  refresh();
  return { ok: true, message: `Despesa “${e.description}” excluída. O registro ficou na auditoria.` };
}
