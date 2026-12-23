import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CalendarX2, Coins, Package, Plus, Search } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { todayLocal } from "@/lib/agenda";
import { formatDateOnly, formatMoney, toDateInput } from "@/lib/format";
import { fmtQty, lotState } from "@/lib/inventory";
import { Badge, EmptyState, LinkButton, PageHeader, Panel, StatCard, Table, Td, Th, chipClass } from "@/components/ui";
import { FilterSheet } from "@/components/sheet";

export const metadata: Metadata = { title: "Estoque" };
const FILTERS = [["", "Em uso"], ["baixo", "Estoque baixo"], ["validade", "Validade"], ["inativos", "Fora de uso"]] as const;

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ q?: string; filtro?: string }> }) {
  const user = await requireUser("inventory.write");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const filtro = FILTERS.find(([k]) => k === sp.filtro)?.[0] ?? "";
  const today = todayLocal();
  const products = (
    await db.product.findMany({ where: { clinicId: user.clinicId }, orderBy: { name: "asc" }, include: { lots: { where: { quantity: { gt: 0 } }, orderBy: { expiresAt: "asc" } } } })
  ).map((p) => {
    const states = p.lots.map((l) => lotState(toDateInput(l.expiresAt) || null, today));
    return {
      ...p,
      low: Number(p.minStock) > 0 && Number(p.quantity) <= Number(p.minStock),
      expired: states.includes("expired"),
      soon: states.includes("soon"),
      next: p.lots.find((l) => l.expiresAt)?.expiresAt ?? null,
    };
  });
  const active = products.filter((p) => p.active);
  const term = q.toLowerCase();
  const rows = (filtro === "inativos" ? products.filter((p) => !p.active) : active)
    .filter((p) => (filtro === "baixo" ? p.low : filtro === "validade" ? p.expired || p.soon : true))
    .filter((p) => !term || [p.name, p.category, p.supplier].some((s) => s?.toLowerCase().includes(term)));
  const href = (f: string) => {
    const u = new URLSearchParams();
    if (f) u.set("filtro", f);
    if (q) u.set("q", q);
    return `/estoque${u.size ? `?${u}` : ""}`;
  };
  const low = active.filter((p) => p.low).length;
  const exp = active.filter((p) => p.expired || p.soon).length;

  return (
    <>
      <PageHeader title="Estoque" hint="Materiais, lotes e validades. O saldo só muda por movimentação registrada." actions={<LinkButton href="/estoque/novo" variant="primario" icon={Plus}>Novo produto</LinkButton>} />
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Package} label="Produtos em uso" value={active.length} />
        <StatCard icon={AlertTriangle} tone={low ? "aviso" : "neutro"} label="Estoque baixo" value={low} hint="no mínimo ou abaixo" href="/estoque?filtro=baixo" />
        <StatCard icon={CalendarX2} tone={exp ? "erro" : "neutro"} label="Validade" value={exp} hint="vencidos ou vencendo em 30 dias" href="/estoque?filtro=validade" />
        <StatCard icon={Coins} label="Valor em estoque" value={formatMoney(active.reduce((s, p) => s + Number(p.quantity) * Number(p.cost), 0))} hint="saldo × último custo" />
      </div>
      <Panel>
        <div className="mb-5 flex flex-wrap items-center gap-2 sm:flex-col sm:items-stretch sm:gap-3 lg:flex-row lg:items-center lg:justify-between">
          <form role="search" className="min-w-0 flex-1 sm:w-full sm:flex-none lg:max-w-sm lg:shrink">
            {filtro && <input type="hidden" name="filtro" value={filtro} />}
            <label className="flex h-10 items-center gap-2 rounded-full border border-linha px-3.5 focus-within:border-marca">
              <Search size={16} className="text-tinta-3" aria-hidden /><span className="sr-only">Produto</span>
              <input name="q" defaultValue={q} placeholder="Nome, categoria ou fornecedor" className="min-w-0 flex-1 bg-transparent text-corpo outline-none" />
            </label>
          </form>
          <FilterSheet title="Mostrar produtos" active={filtro ? FILTERS.find(([k]) => k === filtro)?.[1] : undefined} clear={href("")}>
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map(([k, l]) => (
              <Link key={l} href={href(k)} className={chipClass(filtro === k)}>{l}</Link>
            ))}
          </div>
          </FilterSheet>
        </div>
        {rows.length === 0 ? (
          <EmptyState icon={Package} art={q || filtro ? undefined : "stock"} title={q || filtro ? "Nada neste filtro" : "Nenhum produto cadastrado"} action={!q && !filtro ? <LinkButton href="/estoque/novo" variant="primario" icon={Plus}>Cadastrar o primeiro</LinkButton> : undefined} />
        ) : (
          <Table cards>
            <thead><tr><Th>Produto</Th><Th>Fornecedor</Th><Th className="text-right">Saldo</Th><Th className="text-right">Mínimo</Th><Th>Próxima validade</Th><Th>Situação</Th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="hover:bg-hover">
                  <Td><Link href={`/estoque/${p.id}`} className="hover:underline">{p.name}</Link>{p.category && <span className="block text-legenda text-tinta-3">{p.category}</span>}</Td>
                  <Td className="text-tinta-2">{p.supplier ?? "—"}</Td>
                  <Td className="num whitespace-nowrap text-right">{fmtQty(p.quantity)} {p.unit}</Td>
                  <Td className="num text-right text-tinta-3">{Number(p.minStock) ? fmtQty(p.minStock) : "—"}</Td>
                  <Td className="num text-tinta-2">{p.next ? formatDateOnly(p.next) : "—"}</Td>
                  <Td>
                    <span className="flex flex-wrap gap-1">
                      {p.expired && <Badge tone="erro">Lote vencido</Badge>}
                      {p.soon && <Badge tone="aviso">Vence em breve</Badge>}
                      {p.low && <Badge tone="aviso">Baixo</Badge>}
                      {!p.expired && !p.soon && !p.low && <Badge tone="ok">Normal</Badge>}
                    </span>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </>
  );
}
