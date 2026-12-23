import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, HeartHandshake, Hourglass, Megaphone, RotateCcw, UserPlus, type LucideIcon } from "lucide-react";
import { WhatsApp } from "@/components/icons";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { dayBounds, todayDateOnly } from "@/server/alerts";
import { formatDate, formatDateOnly, plural } from "@/lib/format";
import { LinkButton, PageHeader, Panel, PanelHeader, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Relacionamento" };

type Row = { id: string; name: string; detail: string };

export default async function RelationshipPage() {
  const user = await requireUser("patients.read");
  const clinicId = user.clinicId;
  const today = todayDateOnly();
  const { start } = dayBounds();
  const select = { id: true, fullName: true, source: true, createdAt: true, nextReviewAt: true, communications: { orderBy: { createdAt: "desc" as const }, take: 1, select: { createdAt: true } } };
  const [leads, returns, quotes, recent, sources] = await Promise.all([
    db.patient.findMany({ where: { clinicId, status: "LEAD" }, orderBy: { createdAt: "desc" }, take: 30, select }),
    db.patient.findMany({ where: { clinicId, status: { not: "INACTIVE" }, nextReviewAt: { lte: new Date(today.getTime() + 7 * 86_400_000) } }, orderBy: { nextReviewAt: "asc" }, take: 30, select }),
    can(user.role, "clinical.read") ? db.treatmentPlan.findMany({ where: { clinicId, status: "PRESENTED" }, orderBy: { updatedAt: "asc" }, take: 30, select: { title: true, updatedAt: true, patient: { select } } }) : [],
    db.appointment.findMany({ where: { clinicId, status: "COMPLETED", startAt: { gte: new Date(start.getTime() - 3 * 86_400_000), lt: new Date(start.getTime() + 86_400_000) } }, orderBy: { startAt: "desc" }, take: 30, select: { startAt: true, title: true, procedure: { select: { name: true } }, patient: { select } } }),
    db.patient.groupBy({ by: ["source"], where: { clinicId }, _count: true, orderBy: { _count: { source: "desc" } } }),
  ]);
  type P = (typeof leads)[number];
  const row = (p: P, detail: string): Row => ({ id: p.id, name: p.fullName, detail: `${detail} · ${p.communications[0] ? `último contato ${formatDate(p.communications[0].createdAt)}` : "sem contato registrado"}` });
  const canWrite = can(user.role, "patients.write");
  const total = sources.reduce((s, x) => s + x._count, 0);

  const list = (title: string, subtitle: string, Icon: LucideIcon, rows: Row[], empty: string, template?: string) => (
    <Panel className="min-w-0">
      <PanelHeader icon={Icon} title={`${title}${rows.length ? ` (${rows.length})` : ""}`} subtitle={subtitle} />
      {rows.length === 0 ? <p className="text-apoio text-tinta-3">{empty}</p> : (
        <ul className="divide-y divide-linha">
          {rows.map((r, i) => (
            <li key={`${r.id}-${i}`} className="flex items-center justify-between gap-3 py-2.5 text-corpo">
              <div className="min-w-0"><Link href={`/pacientes/${r.id}/comunicacao`} className="hover:underline">{r.name}</Link><span className="block text-legenda text-tinta-3">{r.detail}</span></div>
              {canWrite && (template ? (
                <a href={`/api/pacientes/${r.id}/whatsapp?modelo=${template}`} target="_blank" rel="noopener" className={buttonClass("suave", "sm")} aria-label={`Preparar WhatsApp para ${r.name}`}><WhatsApp size={14} aria-hidden /> WhatsApp</a>
              ) : (
                <LinkButton href={`/pacientes/${r.id}/comunicacao`} size="sm" variant="fantasma">Contato</LinkButton>
              ))}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );

  return (
    <>
      <PageHeader title="Relacionamento" hint="Quem vale a pena procurar hoje. As mensagens abrem prontas no WhatsApp; nada sai sem você." actions={<LinkButton href="/pacientes" variant="fantasma" icon={ArrowLeft}>Pacientes</LinkButton>} />
      <div className="grid gap-5 xl:grid-cols-2">
        {list("Retornos e revisões", "Vencidos ou nos próximos 7 dias", RotateCcw, returns.map((p) => row(p, `retorno em ${formatDateOnly(p.nextReviewAt)}`)), "Nenhum retorno pendente.", "return")}
        {list("Acompanhamento", "Consultas concluídas nos últimos 3 dias", HeartHandshake, recent.map((a) => row(a.patient, `${a.procedure?.name ?? a.title ?? "Consulta"} em ${formatDate(a.startAt)}`)), "Nenhuma consulta concluída recentemente.", "followup")}
        {list("Ainda não iniciaram", "Contatos que não viraram tratamento", UserPlus, leads.map((p) => row(p, `${p.source ?? "origem não informada"} · desde ${formatDate(p.createdAt)}`)), "Nenhum contato em aberto.")}
        {can(user.role, "clinical.read") && list("Orçamentos sem resposta", "Planos apresentados, do mais antigo ao mais novo", Hourglass, quotes.map((q) => row(q.patient, `${q.title} · desde ${formatDate(q.updatedAt)}`)), "Nenhum orçamento aguardando resposta.")}
        <Panel>
          <PanelHeader icon={Megaphone} title="Origem dos pacientes" subtitle={plural(total, "cadastro", "cadastros")} />
          <ul className="space-y-3 text-corpo">
            {sources.map((s) => (
              <li key={s.source ?? "-"}>
                <div className="flex justify-between"><span>{s.source ?? "Não informada"}</span><span className="num">{s._count}</span></div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-rebaixo"><div className="h-full rounded-full bg-marca" style={{ width: `${(s._count / total) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
