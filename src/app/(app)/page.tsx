import type { Metadata } from "next";
import Link from "next/link";
import {
  Users, UserPlus, CalendarCheck, CalendarPlus, CalendarRange, Activity, CheckCircle2, ChevronDown, ChevronRight, RotateCcw, UserX,
  Wallet, FileText, PencilLine, Stethoscope, BellRing, PhoneCall, ClipboardPen, AlertTriangle, Coffee, type LucideIcon,
} from "lucide-react";
import { requireUser } from "@/server/auth";
import { getDashboard } from "@/server/dashboard";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { APPT_STATUS, type ApptStatus } from "@/lib/agenda";
import { formatDate, formatDateOnly, formatMoney, formatTime, plural } from "@/lib/format";
import { Avatar, Badge, EmptyState, IconBadge, LinkButton, Panel, PanelHeader, StatCard, cx, type Tone } from "@/components/ui";
import { BarChart } from "@/components/bar-chart";
import { QuickStatus } from "@/components/agenda/status-actions";
import { MiniCalendar } from "@/components/mini-calendar";
import { Onboarding } from "@/components/onboarding";
import { onboardingFor } from "@/server/onboarding";

export const metadata: Metadata = { title: "Dashboard" };

function greeting() {
  const h = Number(new Date().toLocaleTimeString("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit" }));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

type Today = Awaited<ReturnType<typeof getDashboard>>["today"][number];
const what = (a: { procedure: { name: string } | null; title: string | null }) => a.procedure?.name ?? a.title ?? "Consulta";

/** Quem está na cadeira ou quem é o próximo: a primeira coisa que a tela responde. */
function Highlight({ a, label, clinical, schedule }: { a: Today; label: string; clinical: boolean; schedule: boolean }) {
  const st = APPT_STATUS[a.status as ApptStatus];
  return (
    <div className="mb-4 rounded-2xl bg-acao-suave p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Avatar name={a.patient.fullName} size={48} />
        <div className="min-w-[min(100%,12rem)] flex-1">
          <p className="text-apoio font-medium text-acao">{label} · <span className="num">{formatTime(a.startAt)}–{formatTime(a.endAt)}</span></p>
          <p className="truncate text-titulo font-medium text-tinta-1">{a.patient.fullName}</p>
          <p className="text-apoio text-tinta-2">{what(a)}{label !== st.label && ` · ${st.label}`}{a.status === "WAITING" && a.arrivedAt && <> · chegou às <span className="num">{formatTime(a.arrivedAt)}</span></>}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {clinical && <LinkButton href={`/pacientes/${a.patient.id}/prontuario`}>Prontuário</LinkButton>}
          <LinkButton href={`/agenda/${a.id}`} variant={schedule && a.status !== "IN_PROGRESS" ? "secundario" : "primario"}>Abrir consulta</LinkButton>
          {schedule && a.status !== "IN_PROGRESS" && <QuickStatus id={a.id} from={a.status as ApptStatus} to={a.status === "WAITING" ? "IN_PROGRESS" : "WAITING"} who={a.patient.fullName} primary />}
        </div>
      </div>
    </div>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ "boas-vindas"?: string }> }) {
  const user = await requireUser();
  const welcome = (await searchParams)["boas-vindas"] === "1";
  const [d, professional, steps] = await Promise.all([
    getDashboard(user.clinicId),
    user.professionalId ? db.professional.findUnique({ where: { id: user.professionalId }, select: { displayName: true } }) : null,
    onboardingFor(user),
  ]);
  const name = professional?.displayName ?? user.name;
  const s = d.stats;
  const seeFinance = can(user.role, "finance.read");
  const clinical = can(user.role, "clinical.read");
  const schedule = can(user.role, "schedule.write");
  const addPatient = can(user.role, "patients.write");
  const todayLong = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" });

  const now = new Date();
  const waiting = (a: Today) => a.status === "SCHEDULED" || a.status === "CONFIRMED";
  const arrived = d.today.filter((a) => a.status === "WAITING").sort((a, b) => (a.arrivedAt?.getTime() ?? 0) - (b.arrivedAt?.getTime() ?? 0));
  const current = d.today.find((a) => a.status === "IN_PROGRESS");
  const next = d.today.find((a) => waiting(a) && a.endAt > now);
  const highlight = current ?? arrived[0] ?? next; // quem já chegou passa à frente de quem ainda não chegou
  const closed = (a: Today) => a.status === "COMPLETED" || a.status === "NO_SHOW";
  const others = d.today.filter((a) => a.id !== highlight?.id);
  const rest = [...others.filter((a) => a.status === "WAITING"), ...others.filter((a) => a.status !== "WAITING" && !closed(a)), ...others.filter(closed)]; // o que falta vem antes do que já passou
  const left = arrived.length + d.today.filter((a) => waiting(a) && a.endAt > now).length;
  const unconfirmed = d.today.filter((a) => a.status === "SCHEDULED" && a.startAt > now).length;
  // Passou do horário e ninguém registrou o que aconteceu
  const stale = d.today.filter((a) => waiting(a) && a.endAt <= now);

  const attention: { key: string; icon: LucideIcon; tone: Tone; title: string; detail: string; href: string }[] = [
    ...(stale.length ? [{ key: "stale", icon: AlertTriangle, tone: "erro" as Tone, title: `${plural(stale.length, "consulta passou", "consultas passaram")} do horário`, detail: "Registre se foi realizada ou se houve falta", href: `/agenda/${stale[0].id}` }] : []),
    ...(seeFinance && s.overdueCount ? [{ key: "overdue", icon: Wallet, tone: "erro" as Tone, title: `${formatMoney(s.overdue)} em atraso`, detail: plural(s.overdueCount, "parcela vencida", "parcelas vencidas"), href: "/financeiro/receber?situacao=vencidas" }] : []),
    ...(unconfirmed ? [{ key: "confirm", icon: PhoneCall, tone: "info" as Tone, title: `Confirmar ${plural(unconfirmed, "consulta", "consultas")} de hoje`, detail: "Ainda sem confirmação de presença", href: "/agenda" }] : []),
    ...(s.pendingReturns ? [{ key: "returns", icon: RotateCcw, tone: "aviso" as Tone, title: plural(s.pendingReturns, "retorno vencido", "retornos vencidos"), detail: "Pacientes que já deveriam ter voltado", href: "/pacientes?filtro=retorno" }] : []),
    ...(clinical && s.drafts ? [{ key: "drafts", icon: PencilLine, tone: "aviso" as Tone, title: plural(s.drafts, "prontuário com evolução em rascunho", "prontuários com evolução em rascunho"), detail: "Finalize para valer como registro", href: "/prontuarios?filtro=rascunho" }] : []),
  ];

  const money: { label: string; value: number; hint: string; href: string; alert?: boolean }[] = [
    { label: "Recebido no mês", value: s.received, hint: "pagamentos que entraram", href: "/financeiro" },
    { label: `Faturamento de ${d.monthLabel.split(" ")[0]}`, value: s.billed, hint: "cobranças com vencimento no mês", href: "/financeiro" },
    { label: "A receber", value: s.pending, hint: "todas as parcelas em aberto", href: "/financeiro/receber" },
    { label: "Em atraso", value: s.overdue, hint: s.overdueCount ? plural(s.overdueCount, "parcela vencida", "parcelas vencidas") : "nada vencido", href: "/financeiro/receber?situacao=vencidas", alert: s.overdue > 0 },
  ];

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-corpo text-tinta-3 first-letter:uppercase">{todayLong}</p>
          <h1 className="titulo-tela mt-1 text-tela sm:text-saudacao">{greeting()}, {name.split(" ").slice(0, 2).join(" ")}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {can(user.role, "documents.issue") && <LinkButton href="/documentos/novo" icon={FileText}>Gerar documento</LinkButton>}
          {addPatient && <LinkButton href="/pacientes/novo" icon={UserPlus} className="sm:hidden">Novo paciente</LinkButton>}
          {schedule && <LinkButton href="/agenda/nova" icon={CalendarPlus} variant={addPatient ? "secundario" : "primario"}>Agendar consulta</LinkButton>}
        </div>
      </section>

      {steps && <Onboarding steps={steps} welcome={welcome} />}

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <PanelHeader
            icon={CalendarCheck}
            title="Hoje"
            subtitle={s.apptToday === 0 ? "Nenhuma consulta marcada" : `${plural(s.apptToday, "consulta", "consultas")} · ${left === 0 ? "nenhuma pela frente" : `${left} pela frente${arrived.length ? `, ${arrived.length} aguardando` : ""}`} · ${s.apptWeek} na semana`}
            action={<LinkButton href="/agenda" size="sm" variant="fantasma">Abrir agenda</LinkButton>}
          />
          {highlight && <Highlight a={highlight} label={current ? "Em atendimento" : arrived.length ? "Aguardando" : "Próximo paciente"} clinical={clinical} schedule={schedule} />}
          {d.today.length === 0 ? (
            <EmptyState icon={Coffee} title="Agenda livre hoje" action={schedule ? <LinkButton href="/agenda/nova" size="sm" icon={CalendarPlus}>Agendar consulta</LinkButton> : undefined} />
          ) : (
            <ul className="divide-y divide-linha">
              {rest.map((a) => {
                const st = APPT_STATUS[a.status as ApptStatus];
                const over = closed(a);
                const quick = schedule && (waiting(a) || (a.status === "WAITING" && !current));
                return (
                  <li key={a.id} className="flex items-center gap-2">
                    <Link href={`/agenda/${a.id}`} className="-mx-2 flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 hover:bg-hover">
                      <span className={cx("num w-12 shrink-0 text-corpo", over ? "text-tinta-3" : "font-medium text-tinta-1")}>{formatTime(a.startAt)}</span>
                      <span className="min-w-0 flex-1">
                        <span className={cx("block truncate text-corpo", over ? "text-tinta-2" : "text-tinta-1")}>{a.patient.fullName}</span>
                        <span className="block truncate text-apoio text-tinta-3">{a.status === "WAITING" && a.arrivedAt ? `Chegou às ${formatTime(a.arrivedAt)} · ` : ""}{what(a)}</span>
                        {/* com o botão ao lado, no celular a situação desce para não cortar o nome */}
                        {quick && <Badge tone={st.tone} className="mt-1 sm:hidden">{st.label}</Badge>}
                      </span>
                      <Badge tone={st.tone} className={quick ? "max-sm:hidden" : undefined}>{st.label}</Badge>
                    </Link>
                    {schedule && waiting(a) && <QuickStatus id={a.id} from={a.status as ApptStatus} to="WAITING" who={a.patient.fullName} />}
                    {schedule && a.status === "WAITING" && !current && <QuickStatus id={a.id} from="WAITING" to="IN_PROGRESS" who={a.patient.fullName} />}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel>
          <PanelHeader icon={BellRing} title="Precisa de atenção" />
          {attention.length === 0 ? (
            <p className="flex items-center gap-2 rounded-2xl bg-ok-suave px-4 py-3 text-corpo text-ok"><CheckCircle2 size={17} aria-hidden /> Nada pendente agora.</p>
          ) : (
            <ul className="space-y-1">
              {attention.map((a) => (
                <li key={a.key}>
                  <Link href={a.href} className="-mx-2 flex items-center gap-3 rounded-2xl px-2 py-2.5 hover:bg-hover">
                    <IconBadge icon={a.icon} tone={a.tone} size={34} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-corpo text-tinta-1">{a.title}</span>
                      <span className="block text-apoio text-tinta-3">{a.detail}</span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-tinta-3" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {seeFinance && (
        <Panel aria-label="Financeiro do mês" className="p-2 sm:p-2">
          <div className="grid grid-cols-2 xl:grid-cols-4">
            {money.map((m) => (
              <Link key={m.label} href={m.href} className="rounded-[18px] p-3 hover:bg-hover sm:p-4">
                <span className="block text-apoio text-tinta-2">{m.label}</span>
                <span className={cx("num mt-1 block text-titulo font-medium sm:text-numero-sm sm:font-normal", m.alert ? "text-erro" : "text-tinta-1")}>{formatMoney(m.value)}</span>
                <span className="mt-0.5 block text-apoio text-tinta-3">{m.hint}</span>
              </Link>
            ))}
          </div>
        </Panel>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <PanelHeader icon={CalendarRange} title="Próximos dias" subtitle="Consultas agendadas e confirmadas depois de hoje" action={<LinkButton href="/agenda?v=semana" size="sm" variant="fantasma">Ver semana</LinkButton>} />
          {d.upcoming.length === 0 ? (
            <EmptyState icon={CalendarCheck} art="appointments" title="Nenhuma consulta nos próximos dias">Marque pela Agenda ou pelo perfil do paciente.</EmptyState>
          ) : (
            <ul className="divide-y divide-linha">
              {d.upcoming.map((a) => (
                <li key={a.id}>
                  <Link href={`/agenda/${a.id}`} className="-mx-2 flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 hover:bg-hover">
                    <span className="w-20 shrink-0">
                      <span className="block text-corpo text-tinta-1 first-letter:uppercase">{formatDate(a.startAt, { weekday: "short", day: "2-digit" })}</span>
                      <span className="num block text-apoio text-tinta-3">{formatTime(a.startAt)}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-corpo text-tinta-1">{a.patient.fullName}</span>
                      <span className="block truncate text-apoio text-tinta-3">{what(a)}</span>
                    </span>
                    <Badge tone={APPT_STATUS[a.status as ApptStatus].tone}>{APPT_STATUS[a.status as ApptStatus].label}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel>
          <PanelHeader icon={CalendarRange} title="Este mês" subtitle="Dias com consultas marcadas" />
          <MiniCalendar {...d.calendar} linkDays />
        </Panel>
      </div>

      {/* Acompanhamento: continua aqui, sem disputar atenção com o dia */}
      <details className="group rounded-[var(--radius-painel)] border border-linha bg-superficie shadow-card">
        <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-[var(--radius-painel)] px-5 py-4 hover:bg-hover sm:px-6 [&::-webkit-details-marker]:hidden">
          <IconBadge icon={Activity} />
          <span className="min-w-0 flex-1">
            <span className="block text-titulo font-medium text-tinta-1">Como vai o consultório</span>
            <span className="block text-apoio text-tinta-3">Pacientes, faltas, retornos, últimos atendimentos e gráficos</span>
          </span>
          <ChevronDown size={18} className="text-tinta-3 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="space-y-6 px-5 pb-6 sm:px-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard icon={Users} label="Pacientes cadastrados" value={s.totalPatients} hint={plural(s.newPatientsMonth, "novo no mês", "novos no mês")} href="/pacientes" />
            <StatCard icon={Activity} label="Em tratamento" value={s.inTreatment} hint={plural(s.plansCompleted, "tratamento concluído", "tratamentos concluídos")} href="/pacientes?status=IN_TREATMENT" />
            <StatCard icon={UserX} label="Taxa de faltas" value={s.noShowRate === null ? "—" : `${Math.round(s.noShowRate * 100)}%`} hint={s.noShowBase ? `últimos 90 dias · ${plural(s.noShowBase, "consulta", "consultas")}` : "sem consultas nos últimos 90 dias"} />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <section>
              <PanelHeader icon={RotateCcw} title="Retornos" subtitle="Vencidos ou nos próximos 7 dias" />
              {d.returnAlerts.length === 0 ? (
                <p className="text-corpo text-tinta-3">Nenhum por agora. A data de revisão fica no cadastro do paciente.</p>
              ) : (
                <ul>
                  {d.returnAlerts.map((p) => (
                    <li key={p.id}>
                      <Link href={`/pacientes/${p.id}`} className="-mx-2 flex min-h-11 items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-hover">
                        <span className="min-w-0 flex-1 truncate text-corpo">{p.fullName}</span>
                        <span className="num text-apoio text-tinta-3">{formatDateOnly(p.nextReviewAt)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section>
              <PanelHeader icon={UserPlus} title="Últimos cadastros" subtitle="Pacientes mais recentes" />
              {d.latestPatients.length === 0 ? (
                <p className="text-corpo text-tinta-3">Nenhum paciente ainda.</p>
              ) : (
                <ul>
                  {d.latestPatients.map((p) => (
                    <li key={p.id}>
                      <Link href={`/pacientes/${p.id}`} className="-mx-2 flex min-h-11 items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-hover">
                        <span className="min-w-0 flex-1 truncate text-corpo">{p.fullName}</span>
                        <span className="num text-apoio text-tinta-3">nº {p.recordNumber}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            {clinical && (
              <section>
                <PanelHeader icon={Stethoscope} title="Últimos atendimentos" subtitle="Evoluções finalizadas" />
                {d.latestEvolutions.length === 0 ? (
                  <p className="text-corpo text-tinta-3">Nenhum atendimento registrado.</p>
                ) : (
                  <ul>
                    {d.latestEvolutions.map((e) => (
                      <li key={e.id}>
                        <Link href={`/pacientes/${e.patient.id}/prontuario`} className="-mx-2 flex min-h-11 items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-hover">
                          <span className="min-w-0 flex-1"><span className="block truncate text-corpo">{e.patient.fullName}</span><span className="block truncate text-apoio text-tinta-3">{e.procedure}</span></span>
                          <span className="text-apoio text-tinta-3">{formatDate(e.performedAt, { day: "2-digit", month: "short" })}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {seeFinance && (
              <section>
                <PanelHeader icon={Wallet} title="Recebimentos" subtitle="Últimos 6 meses" />
                <BarChart caption="Recebimentos por mês, últimos 6 meses" emptyText="Nenhum pagamento registrado ainda." data={d.revenueSeries.map((r) => ({ label: r.label, fullLabel: r.full, value: r.value, display: formatMoney(r.value) }))} />
              </section>
            )}
            <section>
              <PanelHeader icon={ClipboardPen} title="Novos pacientes" subtitle="Últimos 6 meses" />
              <BarChart caption="Novos pacientes por mês, últimos 6 meses" emptyText="Nenhum paciente cadastrado no período." data={d.patientSeries.map((r) => ({ label: r.label, fullLabel: r.full, value: r.value, display: plural(r.value, "paciente", "pacientes") }))} />
            </section>
          </div>
        </div>
      </details>
    </div>
  );
}
