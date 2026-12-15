import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Boxes, History } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { todayLocal } from "@/lib/agenda";
import { formatDateOnly, formatDateTime, formatMoney, toDateInput } from "@/lib/format";
import { MOVE_LABEL, fmtQty, lotState } from "@/lib/inventory";
import { Alert, Badge, LinkButton, PageHeader, Panel, PanelHeader, Table, Td, Th, cx } from "@/components/ui";
import { MoveForm, ProductForm } from "@/components/inventory/forms";

export const metadata: Metadata = { title: "Produto" };

export default async function ProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const user = await requireUser("inventory.write");
  const { id } = await params;
  const { ok } = await searchParams;
  const p = await db.product.findFirst({
    where: { id, clinicId: user.clinicId },
    include: {
      lots: { where: { quantity: { gt: 0 } }, orderBy: { expiresAt: "asc" } },
      movements: { orderBy: { createdAt: "desc" }, take: 50, include: { lot: { select: { lot: true } }, evolution: { select: { id: true, patientId: true, patient: { select: { fullName: true } } } } } },
    },
  });
  if (!p) notFound();
  const clinical = can(user.role, "clinical.read");
  const [users, cats, evolutions] = await Promise.all([
    db.user.findMany({ where: { clinicId: user.clinicId }, select: { id: true, name: true } }),
    db.product.findMany({ where: { clinicId: user.clinicId, category: { not: null } }, distinct: ["category"], select: { category: true } }),
    clinical ? db.evolution.findMany({ where: { clinicId: user.clinicId }, orderBy: { performedAt: "desc" }, take: 40, select: { id: true, performedAt: true, procedure: true, patient: { select: { fullName: true } } } }) : [],
  ]);
  const name = new Map(users.map((u) => [u.id, u.name]));
  const today = todayLocal();
  const low = Number(p.minStock) > 0 && Number(p.quantity) <= Number(p.minStock);
  const lotLabel = (l: (typeof p.lots)[number]) => `${l.lot ?? "Sem número"}${l.expiresAt ? ` · val. ${formatDateOnly(l.expiresAt)}` : ""} · ${fmtQty(l.quantity)} ${p.unit}`;

  return (
    <>
      <PageHeader
        title={p.name}
        subtitle={[p.category, p.supplier, p.active ? null : "fora de uso"].filter(Boolean).join(" · ") || "Produto do estoque"}
        actions={<LinkButton href="/estoque" variant="fantasma" icon={ArrowLeft}>Estoque</LinkButton>}
      />
      {ok === "criado" && p.movements.length === 0 && <div className="mb-4"><Alert tone="ok">Produto cadastrado. Registre a primeira entrada.</Alert></div>}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <Panel>
            <PanelHeader
              icon={Boxes}
              title={<span className="num text-numero-sm">{fmtQty(p.quantity)} {p.unit}</span>}
              subtitle={`Mínimo ${fmtQty(p.minStock)} · último custo ${formatMoney(p.cost)}`}
              action={low ? <Badge tone="aviso">Estoque baixo</Badge> : undefined}
            />
            {p.lots.length === 0 ? <p className="text-apoio text-tinta-3">Sem saldo em nenhum lote.</p> : (
              <ul className="divide-y divide-linha">
                {p.lots.map((l) => {
                  const s = lotState(toDateInput(l.expiresAt) || null, today);
                  return (
                    <li key={l.id} className="flex items-center justify-between gap-3 py-2.5 text-corpo">
                      <span>
                        {l.lot ? `Lote ${l.lot}` : "Sem número de lote"}
                        <span className="block text-legenda text-tinta-3">{l.expiresAt ? `Validade ${formatDateOnly(l.expiresAt)}` : "Sem validade informada"}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        {s !== "ok" && <Badge tone={s === "expired" ? "erro" : "aviso"}>{s === "expired" ? "Vencido" : "Vence em breve"}</Badge>}
                        <span className="num">{fmtQty(l.quantity)} {p.unit}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
          <Panel>
            <PanelHeader icon={History} title="Histórico" subtitle="Últimas 50 movimentações" />
            {p.movements.length === 0 ? <p className="text-apoio text-tinta-3">Nenhuma movimentação.</p> : (
              <Table cards main={1}>
                <thead><tr><Th>Quando</Th><Th>Tipo</Th><Th className="text-right">Qtd.</Th><Th>Lote</Th><Th>Motivo</Th></tr></thead>
                <tbody>
                  {p.movements.map((m) => {
                    const signed = m.type === "OUT" ? -Number(m.quantity) : Number(m.quantity);
                    return (
                      <tr key={m.id}>
                        <Td className="num whitespace-nowrap text-tinta-2">{formatDateTime(m.createdAt)}<span className="block text-legenda text-tinta-3">{m.createdById ? name.get(m.createdById) : ""}</span></Td>
                        <Td>{MOVE_LABEL[m.type]}</Td>
                        <Td className={cx("num text-right", signed < 0 ? "text-erro" : "text-ok")}>{signed > 0 ? "+" : "−"}{fmtQty(Math.abs(signed))}</Td>
                        <Td className="text-tinta-2">{m.lot?.lot ?? "—"}</Td>
                        <Td className="text-tinta-2">{m.reason ?? "—"}{clinical && m.evolution && <Link href={`/pacientes/${m.evolution.patientId}/prontuario#evolucao-${m.evolution.id}`} className="block text-legenda text-marca hover:underline">{m.evolution.patient.fullName}</Link>}</Td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            )}
          </Panel>
        </div>
        <aside className="space-y-5">
          <Panel>
            <PanelHeader title="Movimentar" />
            <MoveForm productId={p.id} unit={p.unit} lots={p.lots.map((l) => ({ id: l.id, label: lotLabel(l) }))} evolutions={evolutions.map((x) => ({ id: x.id, label: `${formatDateTime(x.performedAt)} · ${x.patient.fullName} · ${x.procedure}` }))} />
          </Panel>
          <Panel>
            <PanelHeader title="Dados do produto" />
            <ProductForm
              key={p.updatedAt.toISOString()}
              categories={cats.map((c) => c.category!)}
              product={{ id: p.id, name: p.name, category: p.category ?? "", supplier: p.supplier ?? "", unit: p.unit, cost: Number(p.cost).toFixed(2).replace(".", ","), minStock: String(Number(p.minStock)).replace(".", ","), active: p.active }}
            />
          </Panel>
        </aside>
      </div>
    </>
  );
}
