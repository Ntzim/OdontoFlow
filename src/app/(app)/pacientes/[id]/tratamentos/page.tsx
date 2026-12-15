import type { Metadata } from "next";
import Link from "next/link";
import { ListChecks, Plus } from "lucide-react";
import { can } from "@/lib/permissions";
import { requireUser } from "@/server/auth";
import { getPatient } from "@/server/patients";
import { db } from "@/lib/db";
import { formatDate, formatMoney, plural } from "@/lib/format";
import { PLAN_STATUS, optionTotals, type PlanStatus } from "@/lib/treatment";
import { Badge, EmptyState, LinkButton, Panel, PanelHeader, Table, Td, Th } from "@/components/ui";

export const metadata: Metadata = { title: "Tratamentos" };

export default async function PatientPlans({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser("clinical.read");
  await getPatient(user, id);
  const plans = await db.treatmentPlan.findMany({
    where: { patientId: id, clinicId: user.clinicId },
    orderBy: { createdAt: "desc" },
    include: { options: { select: { id: true, number: true, discount: true, items: { select: { unitPrice: true, quantity: true, discount: true, done: true } } } } },
  });
  const canWrite = can(user.role, "treatment.write");
  return (
    <Panel>
      <PanelHeader
        icon={ListChecks}
        title="Planos de tratamento"
        subtitle={plans.length ? plural(plans.length, "plano", "planos") : undefined}
        action={canWrite ? <LinkButton href={`/tratamentos/novo?paciente=${id}`} size="sm" variant="primario" icon={Plus}>Novo plano</LinkButton> : undefined}
      />
      {plans.length === 0 ? (
        <EmptyState icon={ListChecks} title="Nenhum plano de tratamento">Marque no odontograma o que está “a realizar” e crie o plano: os dentes entram como procedimentos.</EmptyState>
      ) : (
        <Table cards>
          <thead><tr><Th>Plano</Th><Th>Criado em</Th><Th className="text-right">Valor</Th><Th>Progresso</Th><Th>Situação</Th></tr></thead>
          <tbody>
            {plans.map((p) => {
              const chosen = p.options.find((o) => o.id === p.chosenOptionId);
              const totals = p.options.map((o) => optionTotals(o).total);
              const st = PLAN_STATUS[p.status as PlanStatus];
              return (
                <tr key={p.id} className="hover:bg-hover">
                  <Td><Link href={`/tratamentos/${p.id}`} className="hover:underline">{p.title}</Link><span className="block text-legenda text-tinta-3">{chosen ? `Opção ${chosen.number} aprovada` : plural(p.options.length, "opção", "opções")}</span></Td>
                  <Td className="num text-tinta-2">{formatDate(p.createdAt)}</Td>
                  <Td className="num text-right">{chosen ? formatMoney(optionTotals(chosen).total) : totals.length > 1 ? `${formatMoney(Math.min(...totals))} – ${formatMoney(Math.max(...totals))}` : formatMoney(totals[0] ?? 0)}</Td>
                  <Td className="num text-tinta-3">{chosen ? `${chosen.items.filter((i) => i.done).length}/${chosen.items.length}` : "—"}</Td>
                  <Td><Badge tone={st.tone}>{st.label}</Badge></Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </Panel>
  );
}
