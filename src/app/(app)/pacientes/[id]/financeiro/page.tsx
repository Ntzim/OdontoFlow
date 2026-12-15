import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Wallet } from "lucide-react";
import { requireUser } from "@/server/auth";
import { getPatient } from "@/server/patients";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { todayDateOnly } from "@/server/alerts";
import { RECEIVABLE_STATUS, receivableBalance } from "@/lib/finance";
import { formatDateOnly, formatMoney } from "@/lib/format";
import { Badge, EmptyState, LinkButton, Panel, PanelHeader, Table, Td, Th } from "@/components/ui";

export const metadata: Metadata = { title: "Financeiro do paciente" };

export default async function PatientFinance({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser("finance.read");
  await getPatient(user, id);
  const rows = (await db.receivable.findMany({ where: { clinicId: user.clinicId, patientId: id }, orderBy: { dueDate: "desc" }, include: { payments: { select: { amount: true, cancelledAt: true } } } })).map((r) => ({ ...r, ...receivableBalance(r) }));
  const live = rows.filter((r) => r.status !== "CANCELLED");
  const today = todayDateOnly();
  const sum = (k: "due" | "paid" | "balance") => formatMoney(live.reduce((s, r) => s + r[k], 0));
  return (
    <Panel>
      <PanelHeader icon={Wallet} title="Financeiro" subtitle={live.length ? `Cobrado ${sum("due")} · pago ${sum("paid")} · saldo ${sum("balance")}` : undefined} action={can(user.role, "finance.write") ? <LinkButton href={`/financeiro/receber/nova?paciente=${id}`} size="sm" variant="primario" icon={Plus}>Nova cobrança</LinkButton> : undefined} />
      {rows.length === 0 ? <EmptyState icon={Wallet} title="Nenhuma cobrança">As parcelas dos planos aprovados e as cobranças avulsas aparecem aqui.</EmptyState> : (
        <Table cards main={1}>
          <thead><tr><Th>Vencimento</Th><Th>Descrição</Th><Th className="text-right">Valor</Th><Th className="text-right">Saldo</Th><Th>Situação</Th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const late = r.dueDate < today && (r.status === "OPEN" || r.status === "PARTIAL");
              return (
                <tr key={r.id} className="hover:bg-hover">
                  <Td className="num text-tinta-2">{formatDateOnly(r.dueDate)}</Td>
                  <Td><Link href={`/financeiro/receber/${r.id}`} className="hover:underline">{r.description}</Link></Td>
                  <Td className="num text-right">{formatMoney(r.due)}</Td>
                  <Td className="num text-right">{r.status === "CANCELLED" ? "—" : formatMoney(r.balance)}</Td>
                  <Td>{late ? <Badge tone="erro">Vencida</Badge> : <Badge tone={RECEIVABLE_STATUS[r.status].tone}>{RECEIVABLE_STATUS[r.status].label}</Badge>}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </Panel>
  );
}
