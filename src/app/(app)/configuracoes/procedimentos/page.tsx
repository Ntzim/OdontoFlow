import type { Metadata } from "next";
import Link from "next/link";
import { ListChecks, Plus, Pencil } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { toggleProcedureAction } from "@/server/actions/settings";
import { Badge, EmptyState, LinkButton, Panel, PanelHeader, Table, Td, Th, cx } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import { ProcedureForm, type ProcedureRow } from "./procedure-form";

export const metadata: Metadata = { title: "Procedimentos" };

export default async function ProceduresPage({ searchParams }: { searchParams: Promise<{ editar?: string; novo?: string }> }) {
  const user = await requireUser("settings.write");
  const sp = await searchParams;
  const rows = await db.procedure.findMany({ where: { clinicId: user.clinicId }, orderBy: [{ active: "desc" }, { category: "asc" }, { name: "asc" }] });
  const list: ProcedureRow[] = rows.map((r) => ({ id: r.id, name: r.name, category: r.category, code: r.code, defaultPrice: Number(r.defaultPrice), durationMin: r.durationMin, active: r.active }));
  const editing = sp.editar ? list.find((r) => r.id === sp.editar) ?? null : null;
  const showForm = !!editing || sp.novo === "1";

  return (
    <div className={cx("grid gap-4", showForm && "xl:grid-cols-[minmax(0,1fr)_400px]")}>
      <Panel>
        <PanelHeader
          icon={ListChecks}
          title="Catálogo de procedimentos"
          subtitle="Preço e duração padrão usados em orçamentos e na agenda. Você pode ajustar caso a caso."
          action={<LinkButton href="/configuracoes/procedimentos?novo=1" size="sm" variant="primario" icon={Plus}>Adicionar</LinkButton>}
        />
        {list.length === 0 ? (
          <EmptyState icon={ListChecks} title="Nenhum procedimento cadastrado">Adicione os procedimentos que você realiza.</EmptyState>
        ) : (
          <Table cards>
            <thead>
              <tr><Th>Procedimento</Th><Th>Categoria</Th><Th className="text-right">Valor padrão</Th><Th className="text-right">Duração</Th><Th /></tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className={cx(!p.active && "bg-rebaixo", editing?.id === p.id && "bg-hover")}>
                  <Td>
                    <span className="text-tinta-1">{p.name}</span>
                    {p.code && <span className="ml-2 text-legenda text-tinta-3">{p.code}</span>}
                    {!p.active && <Badge className="ml-2">Desativado</Badge>}
                  </Td>
                  <Td className="text-tinta-2">{p.category ?? "—"}</Td>
                  <Td className="num text-right">{p.defaultPrice > 0 ? formatMoney(p.defaultPrice) : <span className="text-aviso">definir</span>}</Td>
                  <Td className="num text-right text-tinta-2">{p.durationMin} min</Td>
                  <Td className="text-right whitespace-nowrap">
                    <Link href={`/configuracoes/procedimentos?editar=${p.id}`} className="inline-flex items-center gap-1 rounded-full pointer-coarse:min-h-11 px-2.5 py-1 text-apoio text-tinta-2 hover:bg-hover" aria-label={`Editar ${p.name}`}>
                      <Pencil size={13} /> Editar
                    </Link>
                    <form action={toggleProcedureAction} className="inline">
                      <input type="hidden" name="id" value={p.id} />
                      <button className="rounded-full pointer-coarse:min-h-11 px-2.5 py-1 text-apoio text-tinta-3 hover:bg-hover hover:text-tinta-1">{p.active ? "Desativar" : "Reativar"}</button>
                    </form>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
      {showForm && (
        <Panel className="self-start xl:sticky xl:top-24">
          <ProcedureForm key={editing?.id ?? "novo"} procedure={editing} />
        </Panel>
      )}
    </div>
  );
}
