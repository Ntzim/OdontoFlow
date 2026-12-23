import Link from "next/link";
import { CalendarPlus, ChevronLeft, ClipboardPen, Phone, MessageCircle, Cake, ShieldAlert, AlertTriangle, LayoutGrid, UserRound, ClipboardList, HeartPulse, CalendarDays, StickyNote, FileText, ListChecks, Wallet, ImageIcon } from "lucide-react";
import { Tooth, WhatsApp } from "@/components/icons";
import { requireUser } from "@/server/auth";
import { getPatient } from "@/server/patients";
import { audit } from "@/server/audit";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { PATIENT_STATUS_LABEL, PATIENT_STATUS_TONE } from "@/lib/patient-schema";
import { ageFrom, formatDateOnly, formatPhone, onlyDigits } from "@/lib/format";
import { Avatar, Badge, LinkButton, buttonClass } from "@/components/ui";
import { Tabs, type TabItem } from "@/components/tabs";

export default async function PatientLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser("patients.read");
  const p = await getPatient(user, id);
  const clinical = can(user.role, "clinical.read");
  await audit(user, "patient.view", "Patient", id);

  const anamnesis = clinical
    ? await db.clinicalForm.findFirst({ where: { patientId: id, type: "ANAMNESIS" }, orderBy: { version: "desc" }, select: { data: true } })
    : null;
  const a = (anamnesis?.data ?? {}) as Record<string, { answer?: string; detail?: string } | string | undefined>;
  const allergy = typeof a.allergy === "object" && a.allergy?.answer === "yes" ? a.allergy.detail || "sim" : null;
  const flags = clinical
    ? (["cardiac", "diabetes", "hypertension", "bleeding", "anesthesia", "pregnant"] as const).filter((k) => typeof a[k] === "object" && (a[k] as { answer?: string }).answer === "yes")
    : [];
  const FLAG: Record<string, string> = { cardiac: "Cardiopatia", diabetes: "Diabetes", hypertension: "Hipertensão", bleeding: "Hemorragia", anesthesia: "Problema c/ anestesia", pregnant: "Gestante" };

  const age = ageFrom(p.birthDate);
  const base = `/pacientes/${id}`;
  const ic = (I: typeof LayoutGrid) => <I size={14} aria-hidden />;
  const tabs: TabItem[] = [
    { href: base, label: "Visão geral", icon: ic(LayoutGrid), exact: true },
    { href: `${base}/dados`, label: "Dados", icon: ic(UserRound) },
    ...(clinical
      ? [
          { href: `${base}/prontuario`, label: "Prontuário", icon: ic(ClipboardList) },
          { href: `${base}/anamnese`, label: "Anamnese", icon: ic(HeartPulse) },
          { href: `${base}/odontograma`, label: "Odontograma", icon: ic(Tooth) },
          { href: `${base}/tratamentos`, label: "Tratamentos", icon: ic(ListChecks) },
          { href: `${base}/exames`, label: "Exames", icon: ic(ImageIcon) },
        ]
      : []),
    ...(can(user.role, "documents.read") ? [{ href: `${base}/documentos`, label: "Documentos", icon: ic(FileText) }] : []),
    ...(can(user.role, "finance.read") ? [{ href: `${base}/financeiro`, label: "Financeiro", icon: ic(Wallet) }] : []),
    { href: `${base}/consultas`, label: "Consultas", icon: ic(CalendarDays) },
    { href: `${base}/comunicacao`, label: "Comunicação", icon: ic(MessageCircle) },
    { href: `${base}/observacoes`, label: "Observações", icon: ic(StickyNote) },
  ];
  const wa = onlyDigits(p.whatsapp);

  return (
    <>
      <Link href="/pacientes" className="mb-3 -ml-1 hidden min-h-8 items-center pointer-coarse:min-h-11 sm:inline-flex gap-1 rounded-full pr-2 text-apoio text-tinta-3 hover:text-tinta-1">
        <ChevronLeft size={15} /> Pacientes
      </Link>
      <header className="mb-4 flex flex-col gap-3 sm:mb-6 sm:gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3 sm:gap-4">
          <span className="sm:hidden"><Avatar name={p.socialName ?? p.fullName} size={44} /></span>
          <span className="hidden sm:block"><Avatar name={p.socialName ?? p.fullName} size={64} /></span>
          <div className="min-w-0">
            <h1 className="titulo-tela text-numero-sm sm:text-tela">{p.socialName ?? p.fullName}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 sm:mt-1.5 sm:gap-y-1.5 text-apoio text-tinta-3">
              {p.socialName && <span>{p.fullName}</span>}
              <span className="num"><span className="sm:hidden">Nº</span><span className="hidden sm:inline">Prontuário nº</span> {p.recordNumber}</span>
              {age !== null && <span className="inline-flex items-center gap-1"><Cake size={13} aria-hidden /> {age} anos<span className="hidden sm:inline">· {formatDateOnly(p.birthDate)}</span></span>}
              <Badge tone={PATIENT_STATUS_TONE[p.status]}>{PATIENT_STATUS_LABEL[p.status]}</Badge>
              {age !== null && age < 18 && <Badge tone="info"><ShieldAlert size={11} aria-hidden /> Menor de idade</Badge>}
            </div>
            {(allergy || flags.length > 0) && (
              <div className="mt-1.5 flex flex-wrap gap-1.5 sm:mt-2" role="group" aria-label="Alertas de saúde">
                {allergy && <Badge tone="erro" className="whitespace-normal"><AlertTriangle size={11} aria-hidden /> Alergia: {allergy}</Badge>}
                {flags.map((f) => <Badge key={f} tone="aviso">{FLAG[f]}</Badge>)}
              </div>
            )}
          </div>
        </div>
        <div className="flex gap-2 sm:flex-wrap">
          {p.phone && (
            <a href={`tel:+55${onlyDigits(p.phone)}`} aria-label={`Ligar para ${formatPhone(p.phone)}`} className={buttonClass("secundario", "md", "max-sm:size-11 max-sm:shrink-0 max-sm:px-0")}>
              <Phone size={15} aria-hidden /> <span className="hidden sm:inline">{formatPhone(p.phone)}</span>
            </a>
          )}
          {wa && (
            <a href={`https://wa.me/55${wa}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className={buttonClass("secundario", "md", "max-sm:size-11 max-sm:shrink-0 max-sm:px-0")}>
              <WhatsApp size={15} aria-hidden /> <span className="hidden sm:inline">WhatsApp</span>
            </a>
          )}
          {can(user.role, "clinical.write") && <LinkButton href={`${base}/prontuario?nova=1#nova-evolucao`} icon={ClipboardPen} className="max-sm:flex-1 max-sm:px-2"><span className="sm:hidden">Atendimento</span><span className="hidden sm:inline">Registrar atendimento</span></LinkButton>}
          {can(user.role, "schedule.write") && <LinkButton href={`/agenda/nova?paciente=${id}`} variant="primario" icon={CalendarPlus} className="max-sm:flex-1 max-sm:px-2">Agendar</LinkButton>}
        </div>
      </header>
      <Tabs items={tabs} label="Seções do paciente" />
      {children}
    </>
  );
}
