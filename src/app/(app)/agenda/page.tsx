import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, ChevronLeft, ChevronRight, Lock, Trash2, Zap } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { plural } from "@/lib/format";
import { professionalFor } from "@/server/documents";
import { hoursFor } from "@/lib/hours";
import {
  APPT_STATUS,
  WEEKDAY_KEYS,
  addDays,
  dateToLocal,
  dayLabel,
  fmtMinutes,
  isDay,
  isMovable,
  layoutLanes,
  localToDate,
  monthGrid,
  toMinutes,
  todayLocal,
  weekStart,
  type ApptStatus,
} from "@/lib/agenda";
import { LinkButton, PageHeader, Panel, cx } from "@/components/ui";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { AgendaDrag } from "@/components/agenda/agenda-drag";
import { BlockForm } from "@/components/agenda/block-form";
import { deleteBlockAction } from "@/server/actions/agenda";

export const metadata: Metadata = { title: "Agenda" };

const PX_PER_MIN = 1.3;
type View = "dia" | "semana" | "mes";

type Item = { id: string; start: number; end: number; day: string; title: string; sub: string; status: ApptStatus; fitIn: boolean };
type BlockItem = { id: string; start: number; end: number; day: string; reason: string | null };

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ v?: string; data?: string }> }) {
  const user = await requireUser("schedule.read");
  const sp = await searchParams;
  const view: View = sp.v === "semana" || sp.v === "mes" ? sp.v : "dia";
  const today = todayLocal();
  const day = isDay(sp.data) ? sp.data : today;
  const days = view === "dia" ? [day] : view === "semana" ? Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i)) : monthGrid(day);
  const rangeStart = localToDate(days[0], "00:00");
  const rangeEnd = localToDate(addDays(days[days.length - 1], 1), "00:00");

  const professional = await professionalFor(user);
  const [appts, blocks] = await Promise.all([
    db.appointment.findMany({
      where: { clinicId: user.clinicId, startAt: { gte: rangeStart, lt: rangeEnd } },
      orderBy: { startAt: "asc" },
      include: { patient: { select: { fullName: true, socialName: true } }, procedure: { select: { name: true } } },
    }),
    db.scheduleBlock.findMany({ where: { clinicId: user.clinicId, startAt: { lt: rangeEnd }, endAt: { gt: rangeStart } }, orderBy: { startAt: "asc" } }),
  ]);
  const items: Item[] = appts.map((a) => {
    const s = dateToLocal(a.startAt);
    const e = dateToLocal(a.endAt);
    return { id: a.id, day: s.day, start: s.minutes, end: Math.max(e.minutes, s.minutes + 10), title: a.patient.socialName ?? a.patient.fullName, sub: a.procedure?.name ?? a.title ?? "Consulta", status: a.status as ApptStatus, fitIn: a.isFitIn };
  });
  const blockItems: BlockItem[] = blocks.map((b) => {
    const s = dateToLocal(b.startAt);
    const e = dateToLocal(b.endAt);
    return { id: b.id, day: s.day, start: s.minutes, end: e.day === s.day ? e.minutes : 24 * 60, reason: b.reason };
  });

  const hours = hoursFor(professional?.workingHours);
  const canWrite = can(user.role, "schedule.write");
  const qs = (patch: { v?: View; data?: string }) => `/agenda?v=${patch.v ?? view}&data=${patch.data ?? day}`;
  const step = view === "dia" ? 1 : view === "semana" ? 7 : 0;
  const prev = view === "mes" ? `${addDays(`${day.slice(0, 7)}-01`, -1).slice(0, 7)}-01` : addDays(day, -step);
  const next = view === "mes" ? `${addDays(`${day.slice(0, 7)}-01`, 32).slice(0, 7)}-01` : addDays(day, step);
  const title =
    view === "dia"
      ? dayLabel(day)
      : view === "semana"
        ? `${dayLabel(days[0], { day: "numeric", month: "short" })} – ${dayLabel(days[6], { day: "numeric", month: "short", year: "numeric" })}`
        : dayLabel(day, { month: "long", year: "numeric" });

  // Janela de horas mostrada: expediente dos dias visíveis + consultas fora dele
  let minM = 24 * 60;
  let maxM = 0;
  for (const d of view === "mes" ? [] : days) {
    const h = hours[WEEKDAY_KEYS[new Date(`${d}T12:00:00Z`).getUTCDay()]];
    if (h.active) {
      minM = Math.min(minM, toMinutes(h.start));
      maxM = Math.max(maxM, toMinutes(h.end));
    }
  }
  for (const it of items) {
    minM = Math.min(minM, it.start);
    maxM = Math.max(maxM, it.end);
  }
  if (minM >= maxM) {
    minM = 8 * 60;
    maxM = 18 * 60;
  }
  minM = Math.floor(minM / 60) * 60;
  maxM = Math.ceil(maxM / 60) * 60;
  const height = (maxM - minM) * PX_PER_MIN;
  const nowL = dateToLocal(new Date());

  const counts = (list: Item[]) => {
    const active = list.filter((i) => i.status !== "CANCELLED");
    return { total: active.length, confirmed: list.filter((i) => i.status === "CONFIRMED").length, done: list.filter((i) => i.status === "COMPLETED").length, waiting: list.filter((i) => i.status === "WAITING").length, missed: list.filter((i) => i.status === "NO_SHOW").length };
  };
  const visible = items.filter((i) => days.includes(i.day) && (view !== "mes" || i.day.slice(0, 7) === day.slice(0, 7)));
  const c = counts(visible);
  const off = (s: ApptStatus) => s === "CANCELLED" || s === "NO_SHOW";
  const hidden = items.filter((i) => off(i.status) && items.some((o) => o.day === i.day && !off(o.status) && o.start < i.end && o.end > i.start)).length;

  const column = (d: string, compact: boolean) => {
    const h = hours[WEEKDAY_KEYS[new Date(`${d}T12:00:00Z`).getUTCDay()]];
    const inactive = (i: Item) => i.status === "CANCELLED" || i.status === "NO_SHOW";
    const dayItems = items.filter((i) => i.day === d);
    // Canceladas e faltas não disputam largura com quem vai ser atendido
    const laid = layoutLanes(dayItems.filter((i) => !compact || !inactive(i) || !dayItems.some((o) => !inactive(o) && o.start < i.end && o.end > i.start)));
    const taken = [...dayItems, ...blockItems.filter((b) => b.day === d)];
    const freeSlot = (m: number) => !taken.some((t) => t.start < m + 30 && t.end > m && Math.max(t.start - m, m + 30 - t.end) * PX_PER_MIN < 24);
    const slots: number[] = [];
    for (let m = minM; m < maxM; m += 30) slots.push(m);
    const off = (m: number) => !h.active || m < toMinutes(h.start) || m >= toMinutes(h.end) || (h.breakStart && h.breakEnd && m >= toMinutes(h.breakStart) && m < toMinutes(h.breakEnd));
    return (
      <div data-coluna={d} className="relative border-l border-linha" style={{ height }}>
        {slots.map((m) => (
          <div key={m} className={cx("absolute inset-x-0 border-t", m % 60 === 0 ? "border-linha" : "border-dashed border-linha/60", off(m) && "bg-rebaixo/70")} style={{ top: (m - minM) * PX_PER_MIN, height: 30 * PX_PER_MIN }}>
            {canWrite && freeSlot(m) && (
              <Link href={`/agenda/nova?data=${d}&hora=${fmtMinutes(m)}`} className="group absolute inset-0 flex items-center px-2 text-legenda text-transparent hover:bg-acao-suave/50 hover:text-acao" aria-label={`Marcar consulta em ${dayLabel(d, { day: "numeric", month: "long" })} às ${fmtMinutes(m)}`}>
                + {fmtMinutes(m)}
              </Link>
            )}
          </div>
        ))}
        {blockItems.filter((b) => b.day === d).map((b) => (
          <div key={b.id} className="absolute inset-x-1 flex items-start justify-between gap-1 overflow-hidden rounded-xl border border-dashed border-linha-forte px-2 py-1 text-legenda text-tinta-2" style={{ top: (Math.max(b.start, minM) - minM) * PX_PER_MIN, height: (Math.min(b.end, maxM) - Math.max(b.start, minM)) * PX_PER_MIN, background: "repeating-linear-gradient(135deg, var(--rebaixo) 0 6px, transparent 6px 12px)" }}>
            <span className="inline-flex items-center gap-1"><Lock size={11} aria-hidden /> {b.reason || "Bloqueado"}</span>
            {canWrite && !compact && (
              <form action={deleteBlockAction}>
                <input type="hidden" name="id" value={b.id} />
                <ConfirmSubmit label="Remover bloqueio" title="Remover este bloqueio?" description={`O horário das ${fmtMinutes(b.start)} às ${fmtMinutes(b.end)} volta a ficar livre para marcação.`} confirm="Remover bloqueio" className="inline-flex size-7 items-center justify-center rounded-full bg-superficie hover:bg-erro-suave hover:text-erro"><Trash2 size={14} aria-hidden /></ConfirmSubmit>
              </form>
            )}
          </div>
        ))}
        {laid.map((it) => {
          const st = APPT_STATUS[it.status];
          const top = (it.start - minM) * PX_PER_MIN;
          const hgt = Math.max((it.end - it.start) * PX_PER_MIN - 2, 18);
          return (
            <Link
              key={it.id}
              href={`/agenda/${it.id}`}
              {...(canWrite && isMovable(it.status) ? { "data-mover": it.id, "data-dia": it.day, "data-inicio": it.start, "data-fim": it.end, "data-nome": it.title } : {})}
              className={cx(
                "absolute z-[1] overflow-hidden rounded-xl border bg-superficie px-2 py-1 text-left shadow-card transition hover:z-[2] hover:shadow-elevada",
                it.status === "CANCELLED" || it.status === "NO_SHOW" ? "border-dashed border-borda-campo bg-rebaixo shadow-none" : "border-l-4 border-linha border-l-marca",
                it.status === "COMPLETED" && "border-l-ok",
                it.status === "CONFIRMED" && "border-l-info",
                it.status === "IN_PROGRESS" && "border-l-agua-tinta",
                it.status === "WAITING" && "border-l-aviso",
                canWrite && isMovable(it.status) && "[@media(pointer:fine)]:cursor-grab",
              )}
              style={{ top, height: hgt, left: `calc(${(it.lane / it.lanes) * 100}% + 4px)`, width: `calc(${100 / it.lanes}% - 8px)` }}
              title={`${fmtMinutes(it.start)}–${fmtMinutes(it.end)} · ${it.title} · ${it.sub} · ${st.label}`}
            >
              <span className={cx("block truncate text-apoio text-tinta-1", it.status === "CANCELLED" && "line-through")}>
                {it.fitIn && <Zap size={11} className="mr-0.5 inline text-aviso" aria-label="encaixe" />}
                {compact ? it.title.split(" ")[0] : it.title}
              </span>
              {hgt > 32 && <span className="block truncate text-legenda text-tinta-3"><span className="num">{fmtMinutes(it.start)}</span>{!compact && hgt <= 70 && <> · {st.label}</>} · {it.sub}</span>}
              {hgt > 70 && !compact && <span className="mt-0.5 inline-flex items-center gap-1 text-legenda text-tinta-3"><span className={cx("size-1.5 rounded-full", st.dot)} />{st.label}</span>}
            </Link>
          );
        })}
        {d === nowL.day && nowL.minutes >= minM && nowL.minutes <= maxM && (
          <div className="pointer-events-none absolute inset-x-0 z-[3] h-0.5 bg-erro" style={{ top: (nowL.minutes - minM) * PX_PER_MIN }} aria-hidden>
            <span className="absolute -top-1 -left-1 size-2.5 rounded-full bg-erro" />
          </div>
        )}
      </div>
    );
  };

  const hoursRuler = (
    <div className="relative w-12 shrink-0" style={{ height }} aria-hidden>
      {Array.from({ length: (maxM - minM) / 60 + 1 }, (_, i) => minM + i * 60).map((m) => (
        <span key={m} className="num absolute right-2 -translate-y-1/2 text-legenda text-tinta-3" style={{ top: (m - minM) * PX_PER_MIN }}>{fmtMinutes(m)}</span>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Agenda"
        subtitle={professional ? undefined : "Cadastre os dados profissionais em Configurações para usar a agenda."}
        hint={professional ? `${professional.displayName} · clique num horário livre para marcar${view === "mes" || !canWrite ? "" : "; com o mouse, arraste a consulta para remarcar"}` : undefined}
        actions={canWrite ? <LinkButton href={`/agenda/nova?data=${day}`} variant="primario" icon={CalendarPlus}>Nova consulta</LinkButton> : undefined}
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Panel className="min-w-0 p-3 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-linha p-1" role="group" aria-label="Visualização">
              {(["dia", "semana", "mes"] as View[]).map((v) => (
                <Link key={v} aria-current={view === v ? "true" : undefined} href={qs({ v })} className={cx("inline-flex h-9 items-center rounded-full px-3.5 text-apoio pointer-coarse:min-h-11", view === v ? "bg-acao text-acao-texto" : "text-tinta-2 hover:bg-hover")}>
                  {v === "dia" ? "Dia" : v === "semana" ? "Semana" : "Mês"}
                </Link>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <Link href={qs({ data: prev })} className="grid size-9 place-items-center rounded-full border border-linha hover:bg-hover pointer-coarse:size-11" aria-label="Anterior"><ChevronLeft size={16} /></Link>
              <Link href={qs({ data: today })} className="inline-flex h-9 items-center rounded-full border border-linha px-3.5 text-apoio hover:bg-hover pointer-coarse:min-h-11">Hoje</Link>
              <Link href={qs({ data: next })} className="grid size-9 place-items-center rounded-full border border-linha hover:bg-hover pointer-coarse:size-11" aria-label="Próximo"><ChevronRight size={16} /></Link>
            </div>
            <h2 className="ml-1 min-w-0 text-titulo font-medium first-letter:uppercase">{title}</h2>
            <form className="ml-auto flex items-center gap-2" action="/agenda">
              <input type="hidden" name="v" value={view} />
              <label htmlFor="ir-data" className="sr-only">Ir para a data</label>
              <input id="ir-data" type="date" name="data" defaultValue={day} className="campo !h-9 !w-auto !rounded-full !py-0 text-apoio" />
              <button className="h-9 pointer-coarse:min-h-11 rounded-full bg-acao-suave px-3 text-apoio text-acao">Ir</button>
            </form>
          </div>

          {view === "semana" && hidden > 0 && (
            <p className="mb-3 text-apoio text-tinta-3">{plural(hidden, "consulta cancelada ou com falta não aparece", "consultas canceladas ou com falta não aparecem")} aqui por estar no mesmo horário de outra. Abra o dia para ver.</p>
          )}
          {view === "mes" ? (
            <div className="grid grid-cols-7 overflow-hidden rounded-2xl border border-linha text-apoio">
              {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((w) => <div key={w} className="border-b border-linha bg-rebaixo px-2 py-1.5 text-center text-tinta-3">{w}</div>)}
              {days.map((d) => {
                const list = items.filter((i) => i.day === d && i.status !== "CANCELLED");
                const other = d.slice(0, 7) !== day.slice(0, 7);
                return (
                  <Link key={d} href={qs({ v: "dia", data: d })} className={cx("min-h-24 border-b border-l border-linha p-1.5 hover:bg-hover [&:nth-child(7n+1)]:border-l-0", other && "bg-rebaixo/40 text-tinta-3")}>
                    <span className={cx("num inline-grid size-6 place-items-center rounded-full", d === today && "bg-acao text-acao-texto")}>{Number(d.slice(8))}</span>
                    {list.slice(0, 3).map((i) => (
                      <span key={i.id} className="mt-0.5 block truncate text-legenda"><span className={cx("mr-1 inline-block size-1.5 rounded-full align-middle", APPT_STATUS[i.status].dot)} /><span className="num">{fmtMinutes(i.start)}</span> {i.title.split(" ")[0]}</span>
                    ))}
                    {list.length > 3 && <span className="block truncate text-legenda text-marca">+{list.length - 3}<span className="hidden sm:inline"> consultas</span></span>}
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rolagem-fina overflow-x-auto">
              <div className={cx("flex", view === "semana" && "min-w-[760px]")}>
                <div className="w-12 shrink-0" />
                {days.map((d) => (
                  <Link key={d} href={qs({ v: "dia", data: d })} className={cx("flex-1 border-l border-transparent pb-2 text-center text-apoio", d === today ? "text-acao" : "text-tinta-2")}>
                    <span className="block first-letter:uppercase">{dayLabel(d, { weekday: "short" })}</span>
                    <span className={cx("num mx-auto mt-0.5 grid size-7 place-items-center rounded-full text-corpo", d === today && "bg-acao text-acao-texto")}>{Number(d.slice(8))}</span>
                  </Link>
                ))}
              </div>
              <AgendaDrag enabled={canWrite} minM={minM} maxM={maxM} pxPerMin={PX_PER_MIN} className={cx("flex pt-2 pb-3", view === "semana" && "min-w-[760px]")}>
                {hoursRuler}
                {days.map((d) => <div key={d} className="min-w-0 flex-1">{column(d, view === "semana")}</div>)}
              </AgendaDrag>
            </div>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel>
            <h2 className="mb-3 text-titulo font-medium">{view === "dia" ? "Resumo do dia" : view === "semana" ? "Resumo da semana" : "Resumo do mês"}</h2>
            <dl className="grid grid-cols-2 gap-2 text-center">
              {[["Consultas", c.total], ["Confirmadas", c.confirmed], ["Concluídas", c.done], ["Faltas", c.missed]].map(([l, n]) => (
                <div key={l} className="rounded-2xl bg-rebaixo p-3"><dd className="num text-numero-sm text-tinta-1">{n}</dd><dt className="text-legenda text-tinta-3">{l}</dt></div>
              ))}
            </dl>
            {c.waiting > 0 && <p className="mt-3 flex items-center gap-2 text-apoio text-tinta-1"><span className={cx("size-2 rounded-full", APPT_STATUS.WAITING.dot)} />{plural(c.waiting, "paciente aguardando", "pacientes aguardando")}</p>}
            <details className="mt-3 text-apoio text-tinta-2">
              <summary className="flex min-h-9 pointer-coarse:min-h-11 cursor-pointer items-center text-marca">O que significam as cores</summary>
            <ul className="mt-2 space-y-1.5 text-apoio text-tinta-2">
              {(Object.keys(APPT_STATUS) as ApptStatus[]).map((s) => <li key={s} className="flex items-center gap-2"><span className={cx("size-2 rounded-full", APPT_STATUS[s].dot)} />{APPT_STATUS[s].label}</li>)}
              <li className="flex items-center gap-2"><Zap size={12} className="text-aviso" /> Encaixe</li>
            </ul>
            </details>
          </Panel>
          {canWrite && (
            <Panel>
              <h2 className="mb-3 flex items-center gap-2 text-titulo font-medium"><Lock size={15} className="text-marca" /> Bloquear horário</h2>
              <BlockForm day={day} />
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
