"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/server/auth";
import { audit } from "@/server/audit";
import { can } from "@/lib/permissions";
import { parseMoney } from "@/server/document-issue";
import { formObject, formValues, zodFieldErrors, type ActionState } from "@/lib/action";
import { parseDateOnly, toDateInput } from "@/lib/format";
import { todayLocal } from "@/lib/agenda";
import { fmtQty, parseQty, pickLots, round3 } from "@/lib/inventory";
import type { Prisma } from "@/generated/prisma/client";

const qty = z.string({ error: "Informe a quantidade." }).transform((v, ctx) => {
  const n = parseQty(v);
  if (Number.isNaN(n) || n > 1_000_000) {
    ctx.addIssue({ code: "custom", message: "Quantidade inválida. Ex.: 10 ou 2,5." });
    return z.NEVER;
  }
  return n;
});
const money = z.string().optional().transform((v, ctx) => {
  const n = parseMoney(v);
  if (n != null && Number.isNaN(n)) {
    ctx.addIssue({ code: "custom", message: "Valor inválido. Use o formato 12,50." });
    return z.NEVER;
  }
  return n;
});

const productSchema = z.object({
  id: z.string().optional(),
  name: z.string({ error: "Informe o nome." }).min(2, { error: "Informe o nome." }).max(150),
  category: z.string().max(80).optional(),
  supplier: z.string().max(120).optional(),
  unit: z.string({ error: "Informe a unidade." }).max(20),
  cost: money,
  minStock: z.string().optional().transform((v) => v ?? "0").pipe(qty),
});

export async function saveProductAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("inventory.write");
  const values = formValues(form);
  const parsed = productSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error), values };
  const d = parsed.data;
  const dup = await db.product.findFirst({ where: { clinicId: user.clinicId, name: { equals: d.name, mode: "insensitive" }, id: d.id ? { not: d.id } : undefined } });
  if (dup) return { error: "Já existe um produto com este nome.", fieldErrors: { name: "Nome repetido." }, values };
  const existing = d.id ? await db.product.findFirst({ where: { id: d.id, clinicId: user.clinicId } }) : null;
  if (d.id && !existing) return { error: "Produto não encontrado.", values };
  const data = {
    name: d.name,
    category: d.category ?? null,
    supplier: d.supplier ?? null,
    unit: d.unit,
    cost: d.cost ?? 0,
    minStock: d.minStock,
    active: existing ? form.get("active") === "on" : true,
  };
  const id = await db.$transaction(async (tx) => {
    const p = existing ? await tx.product.update({ where: { id: existing.id }, data }) : await tx.product.create({ data: { ...data, clinicId: user.clinicId } });
    await audit(user, existing ? "product.update" : "product.create", "Product", p.id, { before: existing ?? undefined, after: data }, tx);
    return p.id;
  });
  revalidatePath("/estoque", "layout");
  if (!existing) redirect(`/estoque/${id}?ok=criado`);
  return { ok: true, message: "Produto salvo." };
}

const moveSchema = z.object({
  productId: z.string(),
  type: z.enum(["IN", "OUT", "ADJUSTMENT"], { error: "Movimentação inválida." }),
  quantity: qty,
  lotId: z.string().optional(),
  lot: z.string().max(60).optional(),
  expiresAt: z.string().optional().refine((v) => !v || parseDateOnly(v) !== null, { error: "Data inválida." }),
  unitCost: money,
  reason: z.string().max(300).optional(),
  evolutionId: z.string().optional(),
});

class MoveError extends Error {
  constructor(message: string, public field?: string) {
    super(message);
  }
}

export async function moveStockAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("inventory.write");
  const values = formValues(form);
  const parsed = moveSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: "Confira os campos destacados.", fieldErrors: zodFieldErrors(parsed.error), values };
  const d = parsed.data;
  if (d.type !== "ADJUSTMENT" && d.quantity <= 0) return { error: "A quantidade precisa ser maior que zero.", fieldErrors: { quantity: "Maior que zero." }, values };
  if (d.type !== "IN" && !d.reason) return { error: "Informe o motivo.", fieldErrors: { reason: "Obrigatório." }, values };

  // Só a saída se liga a um atendimento, e só para quem pode ver o prontuário
  const evolution = d.type === "OUT" && d.evolutionId && can(user.role, "clinical.read")
    ? await db.evolution.findFirst({ where: { id: d.evolutionId, clinicId: user.clinicId }, select: { id: true, patientId: true } })
    : null;
  if (d.type === "OUT" && d.evolutionId && !evolution) return { error: "Atendimento não encontrado.", fieldErrors: { evolutionId: "Escolha outro." }, values };

  try {
    const message = await db.$transaction(async (tx) => {
      // trava o produto: duas baixas ao mesmo tempo não deixam o saldo negativo
      await tx.$queryRaw`SELECT id FROM "Product" WHERE id = ${d.productId} AND "clinicId" = ${user.clinicId} FOR UPDATE`;
      const p = await tx.product.findFirst({ where: { id: d.productId, clinicId: user.clinicId }, include: { lots: true } });
      if (!p) throw new MoveError("Produto não encontrado.");
      const base = { clinicId: user.clinicId, productId: p.id, type: d.type, reason: d.reason ?? null, evolutionId: evolution?.id ?? null, createdById: user.id };
      const lots = p.lots.map((l) => ({ id: l.id, expiresAt: toDateInput(l.expiresAt) || null, quantity: Number(l.quantity) }));
      const chosen = d.lotId ? lots.find((l) => l.id === d.lotId) : undefined;
      if (d.lotId && !chosen) throw new MoveError("Lote inválido.", "lotId");
      const moves: Prisma.StockMovementCreateManyInput[] = [];
      let delta = 0;

      if (d.type === "IN") {
        if (d.expiresAt && d.expiresAt < todayLocal()) throw new MoveError("Este lote já está vencido. Confira a validade.", "expiresAt");
        const same = p.lots.find((l) => (l.lot ?? "") === (d.lot ?? "") && toDateInput(l.expiresAt) === (d.expiresAt ?? ""));
        const lot = same
          ? await tx.stockLot.update({ where: { id: same.id }, data: { quantity: { increment: d.quantity } } })
          : await tx.stockLot.create({ data: { productId: p.id, lot: d.lot ?? null, expiresAt: parseDateOnly(d.expiresAt), quantity: d.quantity } });
        moves.push({ ...base, lotId: lot.id, quantity: d.quantity, unitCost: d.unitCost });
        delta = d.quantity;
      } else if (d.type === "OUT") {
        let picks: { id: string; quantity: number }[];
        if (chosen) {
          if (chosen.quantity < d.quantity) throw new MoveError(`O lote tem só ${fmtQty(chosen.quantity)} ${p.unit}.`, "quantity");
          picks = [{ id: chosen.id, quantity: d.quantity }];
        } else {
          const r = pickLots(lots, d.quantity, todayLocal());
          if (r.missing) throw new MoveError(`Há só ${fmtQty(r.available)} ${p.unit} dentro da validade. Para descartar um lote vencido, escolha o lote.`, "quantity");
          picks = r.picks;
        }
        for (const k of picks) {
          await tx.stockLot.update({ where: { id: k.id }, data: { quantity: { decrement: k.quantity } } });
          moves.push({ ...base, lotId: k.id, quantity: k.quantity });
        }
        delta = -d.quantity;
      } else {
        // Contagem: informa-se o que há na prateleira e o sistema registra a diferença
        const withStock = lots.filter((l) => l.quantity > 0);
        const target = chosen ?? (withStock.length === 1 ? withStock[0] : undefined);
        if (!target && withStock.length > 1) throw new MoveError("Escolha qual lote foi contado.", "lotId");
        delta = round3(d.quantity - (target?.quantity ?? 0));
        if (delta === 0) throw new MoveError("A quantidade contada é igual ao saldo: nada a ajustar.", "quantity");
        const lotId = target?.id ?? (await tx.stockLot.create({ data: { productId: p.id, quantity: 0 } })).id;
        await tx.stockLot.update({ where: { id: lotId }, data: { quantity: d.quantity } });
        moves.push({ ...base, lotId, quantity: delta });
      }

      await tx.stockMovement.createMany({ data: moves });
      const after = await tx.product.update({
        where: { id: p.id },
        data: { quantity: { increment: delta }, ...(d.type === "IN" && d.unitCost != null ? { cost: d.unitCost } : {}) },
      });
      await audit(user, { IN: "stock.in", OUT: "stock.out", ADJUSTMENT: "stock.adjust" }[d.type], "Product", p.id, {
        before: { quantity: p.quantity },
        after: { quantity: after.quantity, delta, reason: d.reason ?? null, evolutionId: evolution?.id ?? null, lots: moves.map((m) => ({ lotId: m.lotId, quantity: m.quantity })) },
      }, tx);
      return `Movimentação registrada. Saldo: ${fmtQty(after.quantity)} ${p.unit}.`;
    });
    revalidatePath("/estoque", "layout");
    if (evolution) revalidatePath(`/pacientes/${evolution.patientId}`, "layout");
    return { ok: true, message };
  } catch (e) {
    if (e instanceof MoveError) return { error: e.message, fieldErrors: e.field ? { [e.field]: e.message } : undefined, values };
    throw e;
  }
}
