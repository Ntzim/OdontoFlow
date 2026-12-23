import type { Metadata } from "next";
import Link from "next/link";
import { Contact, Users, HeartPulse, ClipboardCheck, Stethoscope, CircleCheck, CircleDashed, UserPlus, FilePlus2, CalendarDays, ShieldCheck, FileText, ImageIcon, Wallet, PencilLine, History, Sparkles, Undo2 } from "lucide-react";
import { Tooth } from "@/components/icons";
import { requireUser } from "@/server/auth";
import { getPatient, getTimeline, type TimelineEvent } from "@/server/patients";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { SPECS, filledCount } from "@/lib/clinical-forms";
import { currentState } from "@/lib/odontogram";
import { formatCpf, formatDate, formatDateOnly, formatPhone, formatCep } from "@/lib/format";
import { Alert, Badge, EmptyState, IconBadge, LinkButton, Panel, PanelHeader, cx, type Tone } from "@/components/ui";

export const metadata: Metadata = { title: "Paciente" };

const KIND: Record<TimelineEvent["kind"], { icon: typeof Contact; tone: Tone }> = {
  cadastro: { icon: UserPlus, tone: "marca" },
  anamnese: { icon: HeartPulse, tone: "agua" },
  inquerito: { icon: ClipboardCheck, tone: "agua" },
  exame: { icon: Stethoscope, tone: "agua" },
  evolucao: { icon: CircleCheck, tone: "ok" },
  rascunho: { icon: PencilLine, tone: "aviso" },
  odontograma: { icon: Tooth, tone: "info" },
  consulta: { icon: CalendarDays, tone: "neutro" },
  consentimento: { icon: ShieldCheck, tone: "neutro" },
  documento: { icon: FileText, tone: "marca" },
  pagamento: { icon: Wallet, tone: "ok" },
  estorno: { icon: Undo2, tone: "neutro" },
  anexo: { icon: ImageIcon, tone: "info" },
};

export default async function PatientOverview({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ novo?: string }> }) {
  const { id } = await params;
  const { novo } = await searchParams;
  const user = await requireUser("patients.read");
  const p = await getPatient(user, id);
  const clinical = can(user.role, "clinical.read");

  const [timeline, forms, teeth, drafts] = await Promise.all([
    getTimeline(id, clinical, can(user.role, "finance.read")),
    clinical
      ? Promise.all((["ANAMNESIS", "DENTAL_INQUIRY", "CLINICAL_EXAM"] as const).map((t) => db.clinicalForm.findFirst({ where: { patientId: id, type: t }, orderBy: { version: "desc" }, select: { data: true, createdAt: true, version: true } })))
      : Promise.resolve([null, null, null]),
    clinical ? db.toothRecord.findMany({ where: { patientId: id }, select: { tooth: true, condition: true, status: true, surfaces: true, notes: true, createdAt: true } }) : Promise.resolve([]),
    clinical ? db.evolution.count({ where: { patientId: id, status: "DRAFT" } }) : Promise.resolve(0),
  ]);

  const teethState = currentState(teeth);
  let planned = 0;
  for (const s of teethState.values()) {
    if (s.whole?.status === "PLANNED" || Object.values(s.faces).some((f) => f.status === "PLANNED")) planned++;
  }

  const steps = [
    { label: "Anamnese", href: `/pacientes/${id}/anamnese`, f: forms[0], spec: SPECS.ANAMNESIS },
    { label: "Inquérito odontológico", href: `/pacientes/${id}/anamnese#inquerito`, f: forms[1], spec: SPECS.DENTAL_INQUIRY },
    { label: "Exame clínico", href: `/pacientes/${id}/prontuario#exame`, f: forms[2], spec: SPECS.CLINICAL_EXAM },
  ];

  const address = [p.street && `${p.street}${p.number ? `, ${p.number}` : ""}`, p.complement, p.district, p.city && `${p.city}${p.state ? ` – ${p.state}` : ""}`, p.zip && formatCep(p.zip)].filter(Boolean).join(" · ");
  const row = (label: string, value?: string | null) =>
    value ? (
      <div className="flex justify-between gap-4 py-1.5 text-corpo">
        <dt className="text-tinta-3">{label}</dt>
        <dd className="text-right text-tinta-1">{value}</dd>
      </div>
    ) : null;

  return (
    <div className="space-y-4">
      {novo === "1" && (
        <Alert tone="ok">
          <span className="inline-flex items-start gap-2">
            <Sparkles size={16} className="mt-0.5 shrink-0" aria-hidden />
            <span>Paciente cadastrado com o prontuário nº {p.recordNumber}. Próximo passo: {clinical ? <Link className="underline" href={`/pacientes/${id}/anamnese`}>preencher a anamnese</Link> : <Link className="underline" href={`/agenda/nova?paciente=${id}`}>agendar a primeira consulta</Link>}{clinical && can(user.role, "schedule.write") && <> ou <Link className="underline" href={`/agenda/nova?paciente=${id}`}>agendar a consulta</Link></>}.</span>
          </span>
        </Alert>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-1">
          <Panel>
            <PanelHeader icon={Contact} title="Cadastro" action={can(user.role, "patients.write") ? <LinkButton href={`/pacientes/${id}/dados`} size="sm" variant="fantasma" icon={PencilLine}>Editar</LinkButton> : undefined} />
            <dl className="divide-y divide-linha">
              {row("CPF", p.cpf ? formatCpf(p.cpf) : null)}
              {row("RG", p.rg ? `${p.rg}${p.rgIssuer ? ` ${p.rgIssuer}` : ""}` : null)}
              {row("WhatsApp", formatPhone(p.whatsapp))}
              {row("Telefone", formatPhone(p.phone))}
              {row("E-mail", p.email)}
              {row("Profissão", p.occupation)}
              {row("Convênio", p.insurance ? `${p.insurance}${p.insuranceNumber ? ` · nº ${p.insuranceNumber}` : ""}` : "Particular")}
              {row("Indicação", p.referredBy ?? p.source)}
              {row("Primeiro atendimento", formatDateOnly(p.firstVisitAt))}
              {row("Revisão / retorno", formatDateOnly(p.nextReviewAt))}
            </dl>
            {address && <p className="mt-3 border-t border-linha pt-3 text-apoio text-tinta-2">{address}</p>}
          </Panel>

          <Panel>
            <PanelHeader icon={Users} title="Responsáveis" subtitle={p.guardians.length ? undefined : "Nenhum responsável cadastrado"} />
            {p.guardians.length > 0 && (
              <ul className="space-y-3">
                {p.guardians.map((g) => (
                  <li key={g.id} className="rounded-2xl bg-rebaixo/60 p-3 text-corpo">
                    <p className="text-tinta-1">{g.name}</p>
                    <p className="text-apoio text-tinta-3">{[g.kinship, g.relation, g.isTreatmentResponsible && "responsável pelo tratamento"].filter(Boolean).join(" · ")}</p>
                    <p className="mt-1 text-apoio text-tinta-2">{[g.cpf && formatCpf(g.cpf), formatPhone(g.phone)].filter(Boolean).join(" · ")}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-4 lg:col-span-2">
          {clinical && (
            <Panel>
              <PanelHeader icon={ClipboardCheck} title="Prontuário" subtitle="Situação do preenchimento" />
              <div className="grid gap-3 sm:grid-cols-3">
                {steps.map((s) => {
                  const data = (s.f?.data ?? null) as Record<string, unknown> | null;
                  const { filled, total } = filledCount(s.spec, data);
                  return (
                    <Link key={s.label} href={s.href} className="rounded-2xl border border-linha p-4 transition hover:border-linha-forte hover:shadow-card">
                      <div className="flex items-center gap-2">
                        {s.f ? <CircleCheck size={16} className="text-ok" aria-hidden /> : <CircleDashed size={16} className="text-tinta-3" aria-hidden />}
                        <span className="text-corpo text-tinta-1">{s.label}</span>
                      </div>
                      <p className="mt-2 text-apoio text-tinta-3">
                        {s.f ? `${filled} de ${total} itens · ${formatDate(s.f.createdAt)}${s.f.version > 1 ? ` · v${s.f.version}` : ""}` : "Não preenchido"}
                      </p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-rebaixo" aria-hidden>
                        <div className="h-full rounded-full bg-marca" style={{ width: `${Math.round((filled / total) * 100)}%` }} />
                      </div>
                    </Link>
                  );
                })}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-linha pt-4 text-apoio">
                <Badge tone={planned ? "erro" : "neutro"}><Tooth size={12} aria-hidden /> {planned} {planned === 1 ? "dente com procedimento a realizar" : "dentes com procedimento a realizar"}</Badge>
                {drafts > 0 && <Badge tone="aviso"><PencilLine size={12} aria-hidden /> {drafts} {drafts === 1 ? "evolução em rascunho" : "evoluções em rascunho"}</Badge>}
                <span className="flex-1" />
                {can(user.role, "clinical.write") && <LinkButton href={`/pacientes/${id}/prontuario?nova=1#nova-evolucao`} size="sm" variant="primario" icon={FilePlus2}>Registrar atendimento</LinkButton>}
              </div>
            </Panel>
          )}

          <Panel>
            <PanelHeader icon={History} title="Linha do tempo" subtitle="Tudo o que aconteceu com este paciente, do mais recente ao mais antigo" />
            {timeline.length === 0 ? (
              <EmptyState icon={History} title="Nada registrado ainda" />
            ) : (
              <ol className="relative space-y-0">
                {timeline.map((ev, i) => {
                  const k = KIND[ev.kind];
                  const body = (
                    <>
                      <p className="text-corpo text-tinta-1">{ev.title}</p>
                      {ev.detail && <p className="text-apoio text-tinta-3">{ev.detail}</p>}
                    </>
                  );
                  return (
                    <li key={ev.id} className="relative flex gap-3 pb-4">
                      {i < timeline.length - 1 && <span className="absolute top-9 bottom-0 left-[17px] w-px bg-linha" aria-hidden />}
                      <IconBadge icon={k.icon} tone={k.tone} size={36} />
                      <div className={cx("min-w-0 flex-1 pt-0.5")}>
                        {ev.href ? <Link href={ev.href} className="block hover:underline">{body}</Link> : body}
                      </div>
                      <time className="num shrink-0 pt-1 text-legenda text-tinta-3" dateTime={ev.at.toISOString()}>{formatDate(ev.at, { day: "2-digit", month: "short", year: "numeric" })}</time>
                    </li>
                  );
                })}
              </ol>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
