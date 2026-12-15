"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/server/auth";
import { audit } from "@/server/audit";
import { saveFile } from "@/server/storage";
import { documentCode, pdfLocation, pdfProfessional, renderLetterhead } from "@/server/documents";
import { formValues, zodFieldErrors, type ActionState } from "@/lib/action";
import { formatDateOnly, formatMoney, parseDateOnly } from "@/lib/format";
import { longDate } from "@/lib/documents";
import { PLAN_NEXT, PLAN_STATUS, addMonthsIso, isPlanEditable, itemTotal, optionTotals, splitInstallments, type PlanStatus } from "@/lib/treatment";
import { parseMoney } from "@/server/document-issue";

const text = (max: number) => z.string().trim().max(max, { error: `Máximo de ${max} caracteres.` }).optional();

async function loadPlan(clinicId: string, id: string) {
  return db.treatmentPlan.findFirst({
    where: { id, clinicId },
    include: { options: { orderBy: { number: "asc" }, include: { items: { orderBy: { position: "asc" } } } } },
  });
}

function refresh(planId: string, patientId: string) {
  revalidatePath(`/tratamentos/${planId}`);
  revalidatePath("/tratamentos");
  revalidatePath(`/pacientes/${patientId}`, "layout");
}

// ─── Criar plano ──────────────────────────────────────────────────────────

const createSchema = z.object({
  patientId: z.string().min(1, { error: "Escolha o paciente." }),
  title: z.string().trim().min(2, { error: "Dê um nome ao plano (ex.: Reabilitação superior)." }).max(120),
});

export async function createPlanAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("treatment.write");
  const parsed = createSchema.safeParse({ patientId: form.get("patientId") ?? "", title: form.get("title") ?? "" });
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const patient = await db.patient.findFirst({ where: { id: parsed.data.patientId, clinicId: user.clinicId }, select: { id: true } });
  if (!patient) return { error: "Paciente não encontrado.", values: formValues(form) };
  const plan = await db.$transaction(async (tx) => {
    const p = await tx.treatmentPlan.create({
      data: { clinicId: user.clinicId, patientId: patient.id, title: parsed.data.title, createdById: user.id, options: { create: [{ number: 1 }] } },
    });
    await audit(user, "plan.create", "TreatmentPlan", p.id, { after: { patientId: patient.id, title: p.title } }, tx);
    return p;
  });
  refresh(plan.id, patient.id);
  redirect(`/tratamentos/${plan.id}`);
}

// ─── Dados gerais do plano ────────────────────────────────────────────────

const planSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(2, { error: "Informe o nome do plano." }).max(120),
  validUntil: z.string().optional().refine((v) => !v || parseDateOnly(v) !== null, { error: "Data inválida." }),
  paymentConditions: text(1000),
  executionNotes: text(2000),
  notes: text(2000),
});

export async function savePlanAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("treatment.write");
  const raw = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const parsed = planSchema.safeParse(raw);
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error), values: formValues(form) };
  const d = parsed.data;
  const plan = await loadPlan(user.clinicId, d.id);
  if (!plan) return { error: "Plano não encontrado." };
  const data = {
    title: d.title,
    validUntil: d.validUntil ? parseDateOnly(d.validUntil) : null,
    paymentConditions: d.paymentConditions || null,
    // anotações de execução continuam editáveis durante o tratamento; o resto só antes da aprovação
    executionNotes: d.executionNotes || null,
    notes: d.notes || null,
  };
  if (!isPlanEditable(plan.status)) {
    const changed = { executionNotes: data.executionNotes, notes: data.notes };
    await db.$transaction(async (tx) => {
      await tx.treatmentPlan.update({ where: { id: plan.id }, data: changed });
      await audit(user, "plan.update", "TreatmentPlan", plan.id, { before: { executionNotes: plan.executionNotes, notes: plan.notes }, after: changed }, tx);
    });
  } else {
    await db.$transaction(async (tx) => {
      await tx.treatmentPlan.update({ where: { id: plan.id }, data });
      await audit(user, "plan.update", "TreatmentPlan", plan.id, {
        before: { title: plan.title, validUntil: plan.validUntil, paymentConditions: plan.paymentConditions, executionNotes: plan.executionNotes, notes: plan.notes },
        after: data,
      }, tx);
    });
  }
  refresh(plan.id, plan.patientId);
  return { ok: true, message: "Dados do plano salvos." };
}

// ─── Opções e itens ───────────────────────────────────────────────────────

const itemSchema = z.object({
  procedureId: z.string().optional().nullable(),
  description: z.string().trim().min(1, { error: "Descreva o procedimento." }).max(200),
  teeth: z.string().trim().max(60).optional().nullable(),
  quantity: z.number().int().min(1, { error: "Quantidade mínima 1." }).max(99),
  unitPrice: z.number().min(0, { error: "Valor inválido." }).max(1_000_000),
  discount: z.number().min(0, { error: "Desconto inválido." }).max(1_000_000),
});

const optionSchema = z.object({
  planId: z.string().min(1),
  number: z.coerce.number().int().min(1).max(3),
  title: text(120),
  description: text(2000),
  risks: text(2000),
  alternatives: text(2000),
  sessions: z.string().optional().refine((v) => !v || /^\d{1,3}$/.test(v), { error: "Informe um número." }),
  estimatedDuration: text(120),
  discount: z.string().optional(),
  notes: text(2000),
});

export async function saveOptionAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("treatment.write");
  const raw = Object.fromEntries([...form.entries()].filter(([k, v]) => typeof v === "string" && k !== "items")) as Record<string, string>;
  const parsed = optionSchema.safeParse(raw);
  const values = formValues(form);
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error), values };
  const d = parsed.data;

  let itemsRaw: unknown;
  try {
    itemsRaw = JSON.parse(String(form.get("items") ?? "[]"));
  } catch {
    return { error: "Não foi possível ler os itens.", values };
  }
  const items = z.array(itemSchema).max(60, { error: "Máximo de 60 itens por opção." }).safeParse(itemsRaw);
  if (!items.success) {
    const first = items.error.issues[0];
    const row = typeof first.path[0] === "number" ? ` (linha ${first.path[0] + 1})` : "";
    return { error: `${first.message}${row}`, values };
  }
  for (const [i, it] of items.data.entries()) {
    if (it.discount > it.unitPrice * it.quantity) return { error: `O desconto da linha ${i + 1} é maior que o valor do item.`, values };
  }
  const discount = parseMoney(d.discount) ?? 0;
  if (Number.isNaN(discount)) return { error: "Desconto da opção inválido.", fieldErrors: { discount: "Use o formato 150,00." }, values };
  const totals = optionTotals({ discount, items: items.data });
  if (totals.total < 0) return { error: "O desconto da opção é maior que o valor dos itens.", fieldErrors: { discount: "Maior que o subtotal." }, values };

  const plan = await loadPlan(user.clinicId, d.planId);
  if (!plan) return { error: "Plano não encontrado.", values };
  if (!isPlanEditable(plan.status)) return { error: "Este plano já foi aprovado ou encerrado: as opções não podem mais ser alteradas.", values };

  const procIds = [...new Set(items.data.map((i) => i.procedureId).filter((v): v is string => !!v))];
  if (procIds.length) {
    const found = await db.procedure.count({ where: { id: { in: procIds }, clinicId: user.clinicId } });
    if (found !== procIds.length) return { error: "Há um procedimento inválido na lista.", values };
  }

  const existing = plan.options.find((o) => o.number === d.number);
  const optData = {
    title: d.title || null,
    description: d.description || null,
    risks: d.risks || null,
    alternatives: d.alternatives || null,
    sessions: d.sessions ? Number(d.sessions) : null,
    estimatedDuration: d.estimatedDuration || null,
    discount,
    notes: d.notes || null,
  };
  await db.$transaction(async (tx) => {
    const opt = existing
      ? await tx.treatmentOption.update({ where: { id: existing.id }, data: optData })
      : await tx.treatmentOption.create({ data: { ...optData, planId: plan.id, number: d.number } });
    await tx.treatmentItem.deleteMany({ where: { optionId: opt.id } });
    if (items.data.length) {
      await tx.treatmentItem.createMany({
        data: items.data.map((it, i) => ({
          optionId: opt.id,
          procedureId: it.procedureId || null,
          description: it.description,
          teeth: it.teeth || null,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          discount: it.discount,
          position: i,
        })),
      });
    }
    await audit(user, existing ? "plan.option.update" : "plan.option.create", "TreatmentPlan", plan.id, {
      before: existing ? { number: existing.number, items: existing.items.map((i) => ({ description: i.description, teeth: i.teeth, quantity: i.quantity, unitPrice: i.unitPrice, discount: i.discount })), discount: existing.discount } : undefined,
      after: { number: d.number, items: items.data, discount, total: totals.total },
    }, tx);
  });
  refresh(plan.id, plan.patientId);
  return { ok: true, message: `Opção ${d.number} salva · total ${formatMoney(totals.total)}.` };
}

export async function addOptionAction(form: FormData) {
  const user = await requireUser("treatment.write");
  const plan = await loadPlan(user.clinicId, String(form.get("planId") ?? ""));
  if (!plan || !isPlanEditable(plan.status)) return;
  const number = [1, 2, 3].find((n) => !plan.options.some((o) => o.number === n));
  if (!number) return;
  // "Duplicar" copia a opção indicada para servir de ponto de partida
  const from = plan.options.find((o) => o.id === form.get("copyFrom"));
  await db.$transaction(async (tx) => {
    await tx.treatmentOption.create({
      data: {
        planId: plan.id,
        number,
        title: from?.title ?? null,
        description: from?.description ?? null,
        discount: from?.discount ?? 0,
        items: from
          ? { create: from.items.map((i) => ({ procedureId: i.procedureId, description: i.description, teeth: i.teeth, quantity: i.quantity, unitPrice: i.unitPrice, discount: i.discount, position: i.position })) }
          : undefined,
      },
    });
    await audit(user, "plan.option.create", "TreatmentPlan", plan.id, { after: { number, copiedFrom: from?.number ?? null } }, tx);
  });
  refresh(plan.id, plan.patientId);
  redirect(`/tratamentos/${plan.id}#opcao-${number}`);
}

export async function deleteOptionAction(form: FormData) {
  const user = await requireUser("treatment.write");
  const plan = await loadPlan(user.clinicId, String(form.get("planId") ?? ""));
  if (!plan || !isPlanEditable(plan.status)) return;
  const opt = plan.options.find((o) => o.id === form.get("optionId"));
  if (!opt || plan.options.length <= 1) return;
  await db.$transaction(async (tx) => {
    await tx.treatmentOption.delete({ where: { id: opt.id } });
    await audit(user, "plan.option.delete", "TreatmentPlan", plan.id, {
      before: { number: opt.number, title: opt.title, items: opt.items.map((i) => ({ description: i.description, teeth: i.teeth, quantity: i.quantity, unitPrice: i.unitPrice, discount: i.discount })) },
    }, tx);
  });
  refresh(plan.id, plan.patientId);
}

// ─── Situação do plano ────────────────────────────────────────────────────

const statusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["DRAFT", "PRESENTED", "APPROVED", "IN_PROGRESS", "COMPLETED", "REJECTED", "CANCELLED"]),
  reason: text(500),
  cancelReceivables: z.boolean(),
});

export async function setPlanStatusAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("treatment.write");
  const parsed = statusSchema.safeParse({ id: form.get("id"), status: form.get("status"), reason: form.get("reason") || undefined, cancelReceivables: form.get("cancelReceivables") === "on" });
  if (!parsed.success) return { error: "Pedido inválido." };
  const d = parsed.data;
  const plan = await loadPlan(user.clinicId, d.id);
  if (!plan) return { error: "Plano não encontrado." };
  const from = plan.status as PlanStatus;
  if (!PLAN_NEXT[from].includes(d.status)) return { error: `Não é possível passar de “${PLAN_STATUS[from].label}” para “${PLAN_STATUS[d.status].label}”.` };

  if (d.status === "PRESENTED") {
    const ready = plan.options.filter((o) => o.items.length > 0);
    if (!ready.length) return { error: "Inclua pelo menos um procedimento em alguma opção antes de apresentar." };
  }
  if ((d.status === "CANCELLED" || d.status === "REJECTED") && !d.reason) return { error: "Informe o motivo.", fieldErrors: { reason: "Obrigatório." } };
  if (d.status === "COMPLETED") {
    const chosen = plan.options.find((o) => o.id === plan.chosenOptionId);
    const pending = chosen?.items.filter((i) => !i.done).length ?? 0;
    if (pending && form.get("force") !== "on") return { error: `Ainda há ${pending} procedimento(s) não marcados como realizados. Marque-os ou confirme a conclusão assim mesmo.`, fieldErrors: { force: "pending" } };
  }

  let cancelled = 0;
  await db.$transaction(async (tx) => {
    const note = d.reason ? `${PLAN_STATUS[d.status].label} em ${new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}: ${d.reason}` : null;
    await tx.treatmentPlan.update({
      where: { id: plan.id },
      data: {
        status: d.status,
        completedAt: d.status === "COMPLETED" ? new Date() : undefined,
        notes: note ? [plan.notes, note].filter(Boolean).join("\n") : undefined,
      },
    });
    if (d.status === "CANCELLED" && d.cancelReceivables) {
      // só parcelas sem nenhum pagamento; o que já foi pago continua registrado
      const open = await tx.receivable.findMany({ where: { treatmentPlanId: plan.id, status: "OPEN", payments: { none: { cancelledAt: null } } }, select: { id: true } });
      if (open.length) {
        await tx.receivable.updateMany({ where: { id: { in: open.map((r) => r.id) } }, data: { status: "CANCELLED", notes: `Plano cancelado: ${d.reason}` } });
        cancelled = open.length;
      }
    }
    await audit(user, "plan.status", "TreatmentPlan", plan.id, { before: { status: from }, after: { status: d.status, reason: d.reason ?? null, receivablesCancelled: cancelled } }, tx);
  });
  refresh(plan.id, plan.patientId);
  // a página muda de forma (botões somem), então a confirmação vai pela URL
  redirect(`/tratamentos/${plan.id}?ok=situacao${cancelled ? `&parcelas=${cancelled}` : ""}`);
}

// ─── Aprovação: escolhe a opção e gera as parcelas ────────────────────────

const approveSchema = z.object({
  id: z.string().min(1),
  optionId: z.string().min(1, { error: "Escolha a opção aprovada pelo paciente." }),
  generate: z.boolean(),
  installments: z.coerce.number().int().min(1, { error: "Mínimo 1." }).max(36, { error: "Máximo 36 parcelas." }),
  firstDue: z.string().optional(),
  entry: z.string().optional(),
});

export async function approvePlanAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("treatment.write");
  const values = formValues(form);
  const parsed = approveSchema.safeParse({
    id: form.get("id"),
    optionId: form.get("optionId") ?? "",
    generate: form.get("generate") === "on",
    installments: form.get("installments") || 1,
    firstDue: form.get("firstDue") || undefined,
    entry: form.get("entry") || undefined,
  });
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error), values };
  const d = parsed.data;
  const plan = await loadPlan(user.clinicId, d.id);
  if (!plan) return { error: "Plano não encontrado.", values };
  if (plan.status !== "PRESENTED" && plan.status !== "DRAFT") return { error: "Só planos em elaboração ou apresentados podem ser aprovados.", values };
  const option = plan.options.find((o) => o.id === d.optionId);
  if (!option) return { error: "Opção inválida.", fieldErrors: { optionId: "Escolha uma opção." }, values };
  if (!option.items.length) return { error: "A opção escolhida não tem procedimentos.", values };
  const total = optionTotals(option).total;

  type Parcel = { amount: number; due: string; label: string };
  const parcels: Parcel[] = [];
  if (d.generate && total > 0) {
    const first = d.firstDue && parseDateOnly(d.firstDue) ? d.firstDue : null;
    if (!first) return { error: "Informe o vencimento da primeira parcela.", fieldErrors: { firstDue: "Obrigatório." }, values };
    const entry = parseMoney(d.entry) ?? 0;
    if (Number.isNaN(entry) || entry > total) return { error: "Entrada inválida.", fieldErrors: { entry: "Valor inválido ou maior que o total." }, values };
    const rest = Math.round((total - entry) * 100) / 100;
    if (entry > 0) parcels.push({ amount: entry, due: first, label: "entrada" });
    if (rest > 0) {
      const amounts = splitInstallments(rest, d.installments);
      amounts.forEach((a, i) => parcels.push({ amount: a, due: addMonthsIso(first, entry > 0 ? i + 1 : i), label: `parcela ${i + 1}/${d.installments}` }));
    }
  }

  const approved = await db.$transaction(async (tx) => {
    // só aprova se ainda não foi aprovado: um clique duplo não gera as parcelas em dobro
    const won = await tx.treatmentPlan.updateMany({ where: { id: plan.id, status: { in: ["DRAFT", "PRESENTED"] } }, data: { status: "APPROVED", chosenOptionId: option.id, approvedAt: new Date() } });
    if (!won.count) return false;
    for (const [i, p] of parcels.entries()) {
      await tx.receivable.create({
        data: {
          clinicId: user.clinicId,
          patientId: plan.patientId,
          treatmentPlanId: plan.id,
          description: `${plan.title} – ${p.label}`,
          amount: p.amount,
          dueDate: parseDateOnly(p.due)!,
          installment: i + 1,
          installmentsTotal: parcels.length,
          createdById: user.id,
        },
      });
    }
    await audit(user, "plan.approve", "TreatmentPlan", plan.id, {
      before: { status: plan.status },
      after: { status: "APPROVED", option: option.number, total, receivables: parcels.map((p) => ({ amount: p.amount, due: p.due })) },
    }, tx);
    return true;
  });
  if (!approved) return { error: "Este plano já foi aprovado.", values };
  refresh(plan.id, plan.patientId);
  revalidatePath("/financeiro");
  redirect(`/tratamentos/${plan.id}?ok=aprovado&parcelas=${parcels.length}`);
}

// ─── Execução: procedimentos realizados ───────────────────────────────────

export async function toggleItemDoneAction(form: FormData) {
  const user = await requireUser("treatment.write");
  const itemId = String(form.get("itemId") ?? "");
  const item = await db.treatmentItem.findFirst({
    where: { id: itemId, option: { plan: { clinicId: user.clinicId } } },
    include: { option: { include: { plan: true } } },
  });
  if (!item) return;
  const plan = item.option.plan;
  if (plan.chosenOptionId !== item.optionId || !["APPROVED", "IN_PROGRESS"].includes(plan.status)) return;
  const done = !item.done;
  await db.$transaction(async (tx) => {
    await tx.treatmentItem.update({ where: { id: item.id }, data: { done, doneAt: done ? new Date() : null } });
    if (done && plan.status === "APPROVED") await tx.treatmentPlan.update({ where: { id: plan.id }, data: { status: "IN_PROGRESS" } });
    await audit(user, done ? "plan.item.done" : "plan.item.undone", "TreatmentPlan", plan.id, { after: { item: item.description, teeth: item.teeth } }, tx);
  });
  refresh(plan.id, plan.patientId);
}

// ─── Orçamento em PDF ─────────────────────────────────────────────────────

export async function issueQuoteAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("documents.issue");
  const plan = await db.treatmentPlan.findFirst({
    where: { id: String(form.get("id") ?? ""), clinicId: user.clinicId },
    include: {
      patient: { select: { id: true, fullName: true } },
      options: { orderBy: { number: "asc" }, include: { items: { orderBy: { position: "asc" } } } },
    },
  });
  if (!plan) return { error: "Plano não encontrado." };
  if (plan.status === "CANCELLED") return { error: "Plano cancelado: não é possível emitir orçamento." };
  // Depois de aprovado, o orçamento mostra só a opção escolhida
  const options = plan.options.filter((o) => o.items.length && (!plan.chosenOptionId || o.id === plan.chosenOptionId));
  if (!options.length) return { error: "Inclua procedimentos em alguma opção antes de gerar o orçamento." };
  const prof = await pdfProfessional(user);
  if (!prof) return { error: "Cadastre os dados profissionais em Configurações antes de emitir documentos." };
  const location = await db.location.findFirst({ where: { id: String(form.get("locationId") ?? ""), clinicId: user.clinicId } });
  if (!location) return { error: "Escolha o local de atendimento (endereço do rodapé).", fieldErrors: { locationId: "Obrigatório." } };
  const loc = pdfLocation(location);

  const id = "d" + randomBytes(12).toString("hex");
  const now = new Date();
  const facts = [
    plan.paymentConditions ? { label: "Condições de pagamento", value: plan.paymentConditions } : null,
    plan.validUntil ? { label: "Validade do orçamento", value: formatDateOnly(plan.validUntil) } : null,
    plan.executionNotes ? { label: "Observações", value: plan.executionNotes } : null,
  ].filter((f): f is { label: string; value: string } => !!f);
  const quote = {
    options: options.map((o) => {
      const t = optionTotals(o);
      const desc = [o.description, o.sessions ? `${o.sessions} sessão(ões)` : null, o.estimatedDuration ? `Tempo estimado: ${o.estimatedDuration}` : null].filter(Boolean).join(" · ");
      return {
        number: o.number,
        title: o.title,
        description: desc || null,
        rows: o.items.map((i) => ({
          description: Number(i.discount) > 0 ? `${i.description} (desc. ${formatMoney(i.discount)})` : i.description,
          teeth: i.teeth,
          quantity: i.quantity,
          unit: formatMoney(i.unitPrice),
          total: formatMoney(itemTotal(i)),
        })),
        gross: formatMoney(t.gross - t.itemDiscounts),
        discount: t.discount > 0 ? formatMoney(t.discount) : null,
        total: formatMoney(t.total),
        chosen: o.id === plan.chosenOptionId,
      };
    }),
    facts,
  };
  const intro =
    options.length > 1
      ? `Orçamento de tratamento odontológico para ${plan.patient.fullName} – ${plan.title}. Abaixo estão as opções apresentadas; os valores valem para a opção escolhida.`
      : `Orçamento de tratamento odontológico para ${plan.patient.fullName} – ${plan.title}.`;
  const buffer = await renderLetterhead({
    code: documentCode(id),
    title: "Orçamento",
    centered: false,
    body: intro,
    place: loc?.city ?? "",
    dateText: longDate(now),
    professional: prof.pdf,
    location: loc,
    quote,
  });
  const saved = await saveFile(user.clinicId, buffer, "pdf");
  const stamp = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(now).replace(/\//g, "-");
  const fileName = `Orçamento - ${plan.patient.fullName} - ${stamp}.pdf`.replace(/[\\/:*?"<>|]/g, "");
  await db.$transaction(async (tx) => {
    const file = await tx.storedFile.create({
      data: { clinicId: user.clinicId, patientId: plan.patient.id, kind: "GENERATED_PDF", originalName: fileName, mimeType: "application/pdf", size: saved.size, storageKey: saved.storageKey, sha256: saved.sha256, uploadedById: user.id },
    });
    await tx.document.create({
      data: {
        id,
        clinicId: user.clinicId,
        patientId: plan.patient.id,
        professionalId: prof.id,
        locationId: location.id,
        treatmentPlanId: plan.id,
        type: "QUOTE",
        title: `Orçamento – ${plan.title}`,
        data: { quote, intro, sha256: saved.sha256 } as object,
        fileId: file.id,
        issuedById: user.id,
      },
    });
    await audit(user, "document.issue", "Document", id, { after: { type: "QUOTE", planId: plan.id, patientId: plan.patient.id, sha256: saved.sha256 } }, tx);
  });
  refresh(plan.id, plan.patient.id);
  redirect(`/documentos/${id}?emitido=1`);
}
