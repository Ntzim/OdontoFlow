import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarPlus, CheckSquare, Copy, FileText, ListChecks, Plus, Square, Trash2, Wallet } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { formatDate, formatDateOnly, formatDateTime, formatMoney, toDateInput, plural } from "@/lib/format";
import { todayLocal } from "@/lib/agenda";
import { DOC_STATUS_LABEL, DOC_STATUS_TONE } from "@/lib/documents";
import { PLAN_NEXT, PLAN_STATUS, isPlanEditable, itemTotal, optionTotals, type PlanStatus } from "@/lib/treatment";
import { plannedTeeth } from "@/server/treatments";
import { addOptionAction, deleteOptionAction, toggleItemDoneAction } from "@/server/actions/treatments";
import { Alert, Badge, LinkButton, PageHeader, Panel, PanelHeader, buttonClass, cx, type Tone } from "@/components/ui";
import { OptionEditor } from "@/components/treatment/option-editor";
import { ApproveForm, PlanDetailsForm, PlanStatusActions, QuoteForm } from "@/components/treatment/plan-forms";

export const metadata: Metadata = { title: "Plano de tratamento" };

const RECEIVABLE: Record<string, { label: string; tone: Tone }> = {
  OPEN: { label: "Em aberto", tone: "neutro" },
  PARTIAL: { label: "Parcial", tone: "aviso" },
  PAID: { label: "Pago", tone: "ok" },
  CANCELLED: { label: "Cancelado", tone: "neutro" },
};

type Item = { id: string; description: string; teeth: string | null; quantity: number; unitPrice: unknown; discount: unknown; done: boolean; doneAt: Date | null };

function ItemsTable({ items, toggle }: { items: Item[]; toggle?: boolean }) {
  return (
    <ul className="divide-y divide-linha">
      {items.map((i) => (
        <li key={i.id} className="flex items-center gap-3 py-2.5 text-corpo">
          {toggle ? (
            <form action={toggleItemDoneAction}>
              <input type="hidden" name="itemId" value={i.id} />
              <button className={cx("inline-flex h-8 w-8 pointer-coarse:size-11 items-center justify-center rounded-full hover:bg-hover", i.done ? "text-ok" : "text-tinta-3")} aria-label={i.done ? `Desmarcar ${i.description}` : `Marcar ${i.description} como realizado`} aria-pressed={i.done}>
                {i.done ? <CheckSquare size={18} aria-hidden /> : <Square size={18} aria-hidden />}
              </button>
            </form>
          ) : i.done ? <CheckSquare size={18} className="text-ok" aria-label="Realizado" /> : null}
          <div className="min-w-0 flex-1">
            <span className={cx(i.done && toggle && "text-tinta-3 line-through decoration-tinta-3/50")}>{i.description}</span>
            <span className="block text-legenda text-tinta-3">
              {i.teeth ? `${/[,;]|\be\b/.test(i.teeth) ? "Dentes" : "Dente"} ${i.teeth}` : "Sem dente específico"}
              {i.quantity > 1 ? ` · ${i.quantity}x ${formatMoney(i.unitPrice as number)}` : ""}
              {Number(i.discount) > 0 ? ` · desconto ${formatMoney(i.discount as number)}` : ""}
              {i.doneAt ? ` · realizado em ${formatDate(i.doneAt)}` : ""}
            </span>
          </div>
          <span className="num text-tinta-2">{formatMoney(itemTotal(i as { unitPrice: number; quantity: number; discount: number }))}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function PlanPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; parcelas?: string }> }) {
  const user = await requireUser("clinical.read");
  const { id } = await params;
  const sp = await searchParams;
  const plan = await db.treatmentPlan.findFirst({
    where: { id, clinicId: user.clinicId },
    include: {
      patient: { select: { id: true, fullName: true, recordNumber: true } },
      options: { orderBy: { number: "asc" }, include: { items: { orderBy: { position: "asc" } } } },
      receivables: { orderBy: [{ dueDate: "asc" }, { installment: "asc" }], include: { payments: { where: { cancelledAt: null }, select: { amount: true } } } },
      documents: { where: { type: "QUOTE" }, orderBy: { issuedAt: "desc" }, select: { id: true, issuedAt: true, status: true } },
      appointments: { orderBy: { startAt: "asc" }, select: { id: true, startAt: true, status: true, procedure: { select: { name: true } }, title: true } },
    },
  });
  if (!plan) notFound();
  const status = plan.status as PlanStatus;
  const st = PLAN_STATUS[status];
  const canWrite = can(user.role, "treatment.write");
  const editable = canWrite && isPlanEditable(status);
  const executing = status === "APPROVED" || status === "IN_PROGRESS";
  const chosen = plan.options.find((o) => o.id === plan.chosenOptionId) ?? null;

  const [procedures, locations] = await Promise.all([
    editable ? db.procedure.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, defaultPrice: true } }) : [],
    can(user.role, "documents.issue") ? db.location.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: [{ isDefault: "desc" }, { name: "asc" }], select: { id: true, name: true, isDefault: true } }) : [],
  ]);
  const procOpts = procedures.map((p) => ({ id: p.id, name: p.name, price: Number(p.defaultPrice) }));
  const planned = editable ? await plannedTeeth(user.clinicId, plan.patientId, procOpts) : [];
  const withItems = plan.options.filter((o) => o.items.length);
  const pendingItems = chosen?.items.filter((i) => !i.done).length ?? 0;

  return (
    <>
      <PageHeader
        title={plan.title}
        subtitle={
          <>
            <Link href={`/pacientes/${plan.patient.id}/tratamentos`} className="hover:underline">{plan.patient.fullName}</Link> · prontuário nº {plan.patient.recordNumber} · criado em {formatDate(plan.createdAt)}
          </>
        }
        actions={
          <>
            <LinkButton href="/tratamentos" variant="fantasma" icon={ArrowLeft}>Tratamentos</LinkButton>
            {executing && can(user.role, "schedule.write") && (
              <LinkButton href={`/agenda/nova?paciente=${plan.patientId}&plano=${plan.id}`} variant="primario" icon={CalendarPlus}>Agendar sessão</LinkButton>
            )}
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          {sp.ok === "aprovado" && chosen && (
            <Alert tone="ok">
              Opção {chosen.number} aprovada.{" "}
              {Number(sp.parcelas) > 0 ? `${plural(Number(sp.parcelas), "lançamento gerado", "lançamentos gerados")} em contas a receber.` : "Nenhum lançamento gerado no financeiro."}
            </Alert>
          )}
          {sp.ok === "situacao" && (
            <Alert tone="ok">
              Situação atualizada: {st.label.toLowerCase()}.{Number(sp.parcelas) > 0 ? ` ${plural(Number(sp.parcelas), "parcela sem pagamento foi cancelada", "parcelas sem pagamento foram canceladas")}.` : ""}
            </Alert>
          )}
          {executing && chosen && pendingItems === 0 && chosen.items.length > 0 && (
            <Alert tone="ok">Todos os procedimentos da opção escolhida foram realizados. Se o tratamento terminou, use “Concluir tratamento”.</Alert>
          )}

          {chosen && (
            <Panel>
              <PanelHeader
                icon={ListChecks}
                title={`Opção ${chosen.number} aprovada${chosen.title ? ` – ${chosen.title}` : ""}`}
                subtitle={`${chosen.items.length - pendingItems} de ${chosen.items.length} procedimentos realizados · aprovado em ${formatDate(plan.approvedAt)} · total ${formatMoney(optionTotals(chosen).total)}`}
              />
              {executing && canWrite && <p className="mb-2 text-apoio text-tinta-3">Marque cada procedimento conforme for realizado. O registro clínico de cada sessão continua sendo feito na evolução.</p>}
              <ItemsTable items={chosen.items} toggle={executing && canWrite} />
            </Panel>
          )}

          {plan.options.map((o) => {
            if (o.id === chosen?.id) return null;
            const t = optionTotals(o);
            return (
              <Panel key={o.id} id={`opcao-${o.number}`} className={cx(!editable && "bg-rebaixo")}>
                <PanelHeader
                  title={<>Opção {o.number}{o.title ? <span className="text-tinta-3"> – {o.title}</span> : null}</>}
                  subtitle={editable ? undefined : `${plural(o.items.length, "procedimento", "procedimentos")} · ${formatMoney(t.total)}${chosen ? " · não escolhida" : ""}`}
                  action={
                    editable ? (
                      <div className="flex gap-1.5">
                        {plan.options.length < 3 && (
                          <form action={addOptionAction}>
                            <input type="hidden" name="planId" value={plan.id} />
                            <input type="hidden" name="copyFrom" value={o.id} />
                            <button className={buttonClass("fantasma", "sm")} title="Criar outra opção a partir desta"><Copy size={14} aria-hidden /> Duplicar</button>
                          </form>
                        )}
                        {plan.options.length > 1 && (
                          <form action={deleteOptionAction}>
                            <input type="hidden" name="planId" value={plan.id} />
                            <input type="hidden" name="optionId" value={o.id} />
                            <button className={buttonClass("fantasma", "sm", "hover:text-erro")}><Trash2 size={14} aria-hidden /> Excluir</button>
                          </form>
                        )}
                      </div>
                    ) : undefined
                  }
                />
                {editable ? (
                  <OptionEditor
                    planId={plan.id}
                    procedures={procOpts}
                    planned={planned}
                    option={{
                      number: o.number,
                      title: o.title,
                      description: o.description,
                      risks: o.risks,
                      alternatives: o.alternatives,
                      sessions: o.sessions,
                      estimatedDuration: o.estimatedDuration,
                      discount: Number(o.discount),
                      notes: o.notes,
                      items: o.items.map((i) => ({ procedureId: i.procedureId, description: i.description, teeth: i.teeth, quantity: i.quantity, unitPrice: Number(i.unitPrice), discount: Number(i.discount) })),
                    }}
                  />
                ) : o.items.length ? (
                  <>
                    {o.description && <p className="mb-2 text-corpo text-tinta-2">{o.description}</p>}
                    <ItemsTable items={o.items} />
                  </>
                ) : (
                  <p className="text-apoio text-tinta-3">Sem procedimentos.</p>
                )}
              </Panel>
            );
          })}

          {editable && plan.options.length < 3 && (
            <form action={addOptionAction}>
              <input type="hidden" name="planId" value={plan.id} />
              <button className={buttonClass("secundario", "md", "w-full border-dashed")}><Plus size={16} aria-hidden /> Adicionar opção {plan.options.length + 1} em branco</button>
            </form>
          )}

          <Panel>
            <PanelHeader title="Dados do plano" subtitle={editable ? "Validade e condições saem no orçamento impresso." : "Depois da aprovação, só as anotações podem mudar."} />
            {canWrite ? (
              <PlanDetailsForm
                editable={editable}
                plan={{ id: plan.id, title: plan.title, validUntil: toDateInput(plan.validUntil), paymentConditions: plan.paymentConditions ?? "", executionNotes: plan.executionNotes ?? "", notes: plan.notes ?? "" }}
              />
            ) : (
              <dl className="grid gap-3 text-corpo sm:grid-cols-2">
                <div><dt className="text-tinta-3">Validade</dt><dd>{plan.validUntil ? formatDateOnly(plan.validUntil) : "—"}</dd></div>
                <div><dt className="text-tinta-3">Condições de pagamento</dt><dd className="whitespace-pre-line">{plan.paymentConditions ?? "—"}</dd></div>
                <div className="sm:col-span-2"><dt className="text-tinta-3">Execução</dt><dd className="whitespace-pre-line">{plan.executionNotes ?? "—"}</dd></div>
              </dl>
            )}
            {!editable && (plan.paymentConditions || plan.validUntil) && canWrite && (
              <p className="mt-3 text-apoio text-tinta-3">
                Validade: {plan.validUntil ? formatDateOnly(plan.validUntil) : "—"} · Pagamento: {plan.paymentConditions ?? "—"}
              </p>
            )}
          </Panel>
        </div>

        <aside className="space-y-5">
          <Panel>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-titulo font-medium">Situação</h2>
              <Badge tone={st.tone}>{st.label}</Badge>
            </div>
            <p className="mb-4 text-apoio text-tinta-3">{st.hint}</p>
            {canWrite && PLAN_NEXT[status].length > 0 && <PlanStatusActions id={plan.id} next={PLAN_NEXT[status]} hasReceivables={plan.receivables.some((r) => r.status === "OPEN")} />}
            {plan.completedAt && <p className="mt-3 text-apoio text-tinta-3">Concluído em {formatDateTime(plan.completedAt)}</p>}
            {plan.notes && !canWrite && <p className="mt-3 whitespace-pre-line text-apoio text-tinta-3">{plan.notes}</p>}
          </Panel>

          {canWrite && (status === "PRESENTED" || status === "DRAFT") && withItems.length > 0 && (
            <Panel>
              <PanelHeader title="Aprovação" subtitle="Registre a opção que o paciente escolheu. As opções ficam travadas depois disso." />
              <ApproveForm id={plan.id} today={todayLocal()} options={withItems.map((o) => ({ id: o.id, number: o.number, title: o.title, total: optionTotals(o).total }))} />
            </Panel>
          )}

          {can(user.role, "documents.read") && (plan.documents.length > 0 || (status !== "CANCELLED" && withItems.length > 0)) && (
            <Panel>
              <PanelHeader icon={FileText} title="Orçamento" subtitle={chosen ? "Sai só a opção aprovada." : "Sai com todas as opções que têm procedimentos."} />
              {can(user.role, "documents.issue") && status !== "CANCELLED" && withItems.length > 0 && <QuoteForm id={plan.id} locations={locations} />}
              {plan.documents.length > 0 && (
                <ul className="mt-4 space-y-1.5 text-apoio">
                  {plan.documents.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-2">
                      <Link href={`/documentos/${d.id}`} className="hover:underline">{formatDateTime(d.issuedAt)}</Link>
                      <Badge tone={DOC_STATUS_TONE[d.status]}>{DOC_STATUS_LABEL[d.status]}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}

          {plan.receivables.length > 0 && can(user.role, "finance.read") && (
            <Panel>
              <PanelHeader icon={Wallet} title="Financeiro" subtitle={plural(plan.receivables.length, "lançamento", "lançamentos")} action={<LinkButton href={`/financeiro/receber?paciente=${plan.patientId}`} size="sm" variant="fantasma">Abrir</LinkButton>} />
              <ul className="space-y-2 text-apoio">
                {plan.receivables.map((r) => {
                  const paid = r.payments.reduce((s, p) => s + Number(p.amount), 0);
                  return (
                    <li key={r.id} className="flex items-center justify-between gap-2">
                      <span className="min-w-0">
                        <span className="num block">{formatMoney(r.amount)}{paid > 0 && r.status !== "PAID" ? <span className="text-tinta-3"> · pago {formatMoney(paid)}</span> : null}</span>
                        <span className="block text-legenda text-tinta-3">vence {formatDateOnly(r.dueDate)} · {r.installment}/{r.installmentsTotal}</span>
                      </span>
                      <Badge tone={RECEIVABLE[r.status].tone}>{RECEIVABLE[r.status].label}</Badge>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          )}

          {plan.appointments.length > 0 && (
            <Panel>
              <PanelHeader icon={CalendarPlus} title="Sessões agendadas" />
              <ul className="space-y-1.5 text-apoio">
                {plan.appointments.map((a) => (
                  <li key={a.id}>
                    <Link href={`/agenda/${a.id}`} className="hover:underline">{formatDateTime(a.startAt)}</Link>
                    <span className="text-tinta-3"> · {a.procedure?.name ?? a.title ?? "Consulta"}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </aside>
      </div>
    </>
  );
}
