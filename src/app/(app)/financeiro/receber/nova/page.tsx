import type { Metadata } from "next";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { todayLocal } from "@/lib/agenda";
import { Panel, PanelHeader } from "@/components/ui";
import { ReceivableForm } from "@/components/finance/forms";

export const metadata: Metadata = { title: "Nova cobrança" };

export default async function NewReceivablePage({ searchParams }: { searchParams: Promise<{ paciente?: string }> }) {
  const user = await requireUser("finance.write");
  const { paciente } = await searchParams;
  const p = paciente ? await db.patient.findFirst({ where: { id: paciente, clinicId: user.clinicId }, select: { id: true, fullName: true } }) : null;
  return (
    <Panel className="max-w-3xl">
      <PanelHeader title="Nova cobrança" subtitle="Para planos de tratamento, as parcelas são geradas na aprovação do plano." />
      <ReceivableForm patient={p ? { id: p.id, name: p.fullName } : null} today={todayLocal()} />
    </Panel>
  );
}
