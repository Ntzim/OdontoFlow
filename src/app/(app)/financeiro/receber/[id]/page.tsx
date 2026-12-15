import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Receipt, Wallet } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { todayLocal } from "@/lib/agenda";
import { METHOD_LABEL, RECEIVABLE_STATUS, receivableBalance } from "@/lib/finance";
import { formatDate, formatDateOnly, formatDateTime, formatMoney, toDateInput } from "@/lib/format";
import { Alert, Badge, LinkButton, Panel, PanelHeader, cx } from "@/components/ui";
import { CancelReceivable, EditReceivable, PaymentForm, ReversePayment } from "@/components/finance/forms";

export const metadata: Metadata = { title: "Conta a receber" };

const OK: Record<string, string> = { criada: "Cobrança lançada.", pago: "Cobrança lançada e pagamento registrado.", cancelada: "Cobrança cancelada. O registro continua no histórico." };
const plain = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default async function ReceivablePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const user = await requireUser("finance.read");
  const { id } = await params;
  const { ok } = await searchParams;
  const r = await db.receivable.findFirst({
    where: { id, clinicId: user.clinicId },
    include: { patient: { select: { id: true, fullName: true, recordNumber: true } }, payments: { orderBy: { paidAt: "desc" } }, treatmentPlan: { select: { id: true, title: true } } },
  });
  if (!r) notFound();
  const b = receivableBalance(r);
  const canWrite = can(user.role, "finance.write");
  const active = r.status !== "CANCELLED";
  const late = active && r.status !== "PAID" && toDateInput(r.dueDate) < todayLocal();
  const hasPayments = r.payments.some((p) => !p.cancelledAt);

  return (
    <div className="space-y-5">
      <LinkButton href="/financeiro/receber" variant="fantasma" size="sm" icon={ArrowLeft}>Contas a receber</LinkButton>
      {ok && OK[ok] && <Alert tone="ok">{OK[ok]}</Alert>}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <Panel>
            <PanelHeader
              icon={Wallet}
              title={r.description}
              subtitle={<><Link href={`/pacientes/${r.patient.id}/financeiro`} className="hover:underline">{r.patient.fullName}</Link> · prontuário nº {r.patient.recordNumber}</>}
              action={late ? <Badge tone="erro">Vencida</Badge> : <Badge tone={RECEIVABLE_STATUS[r.status].tone}>{RECEIVABLE_STATUS[r.status].label}</Badge>}
            />
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[["Valor", formatMoney(b.due)], ["Pago", formatMoney(b.paid)], ["Saldo", active ? formatMoney(b.balance) : "—"], ["Vencimento", formatDateOnly(r.dueDate)]].map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-rebaixo px-4 py-3"><dt className="text-legenda text-tinta-3">{k}</dt><dd className="num mt-0.5 text-titulo">{v}</dd></div>
              ))}
            </dl>
            {Number(r.discount) > 0 && <p className="mt-3 text-apoio text-tinta-3">Valor original {formatMoney(r.amount)}, com desconto de {formatMoney(r.discount)}.</p>}
            {r.treatmentPlan && can(user.role, "clinical.read") && <p className="mt-4 text-apoio text-tinta-3">Plano de tratamento: <Link href={`/tratamentos/${r.treatmentPlan.id}`} className="text-marca hover:underline">{r.treatmentPlan.title}</Link></p>}
            {r.notes && <p className="mt-3 whitespace-pre-line text-apoio text-tinta-2">{r.notes}</p>}
          </Panel>
          <Panel>
            <PanelHeader icon={Receipt} title="Pagamentos" subtitle="Estornos não apagam o registro" />
            {r.payments.length === 0 ? <p className="text-apoio text-tinta-3">Nenhum pagamento registrado.</p> : (
              <ul className="divide-y divide-linha">
                {r.payments.map((p) => (
                  <li key={p.id} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-3 text-corpo">
                      <div>
                        <span className={cx("num", p.cancelledAt && "text-tinta-3 line-through")}>{formatMoney(p.amount)}</span>
                        <span className="text-tinta-3"> · {METHOD_LABEL[p.method]} · {formatDate(p.paidAt)}</span>
                        {p.notes && <span className="block text-apoio text-tinta-3">{p.notes}</span>}
                        {p.cancelledAt && <span className="block text-apoio text-erro">Estornado em {formatDateTime(p.cancelledAt)}: {p.cancelReason}</span>}
                      </div>
                      {!p.cancelledAt && can(user.role, "documents.issue") && <LinkButton size="sm" variant="suave" icon={FileText} href={`/documentos/novo?paciente=${r.patient.id}&tipo=RECEIPT&valor=${Number(p.amount).toFixed(2)}`}>Emitir recibo</LinkButton>}
                    </div>
                    {!p.cancelledAt && canWrite && <div className="mt-1"><ReversePayment id={p.id} /></div>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        {canWrite && active && (
          <aside className="space-y-5">
            {b.balance > 0 && <Panel id="pagamento" className="scroll-mt-24"><PanelHeader title="Registrar pagamento" subtitle={`Saldo de ${formatMoney(b.balance)}`} /><PaymentForm receivableId={r.id} balance={b.balance} today={todayLocal()} /></Panel>}
            <Panel>
              <PanelHeader title="Alterar cobrança" />
              <EditReceivable key={r.updatedAt.toISOString()} r={{ id: r.id, description: r.description, amount: plain(Number(r.amount)), discount: Number(r.discount) ? plain(Number(r.discount)) : "", dueDate: toDateInput(r.dueDate), notes: r.notes ?? "" }} />
              {!hasPayments && <div className="mt-4 border-t border-linha pt-3"><CancelReceivable id={r.id} /></div>}
            </Panel>
          </aside>
        )}
      </div>
    </div>
  );
}
