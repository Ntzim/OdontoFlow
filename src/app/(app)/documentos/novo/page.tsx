import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Search, Stethoscope, ScrollText, Receipt } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { formatDate, formatDateOnly, formatMoney, formatTime, numberToWordsBRL, onlyDigits } from "@/lib/format";
import { DEFAULT_BODIES, DOC_KINDS, DOC_META, fillTemplate, isDocKind, type DocKind } from "@/lib/documents";
import { dayBounds } from "@/server/alerts";
import { missingCroMessage, patientAddress, signingProfessional } from "@/server/documents";
import { Alert, Avatar, EmptyState, LinkButton, PageHeader, Panel, chipClass } from "@/components/ui";
import { DocumentForm } from "@/components/documents/document-form";
import { CLINICAL_KINDS, FILE_KIND_LABEL } from "@/lib/files";
import type { Prisma } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Novo documento" };

const GROUP_ICON = { Clínicos: Stethoscope, Termos: ScrollText, Administrativos: Receipt } as const;

export default async function NewDocumentPage({ searchParams }: { searchParams: Promise<{ paciente?: string; tipo?: string; modelo?: string; q?: string; valor?: string }> }) {
  const user = await requireUser("documents.issue");
  const sp = await searchParams;
  const kind = isDocKind(sp.tipo) && DOC_META[sp.tipo].layout !== "quote" ? sp.tipo : undefined;
  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ paciente: sp.paciente, tipo: kind, valor: sp.valor, ...patch })) if (v) p.set(k, v);
    return `/documentos/novo?${p}`;
  };

  // 1) paciente
  if (!sp.paciente) {
    const q = (sp.q ?? "").trim().slice(0, 80);
    const where: Prisma.PatientWhereInput = { clinicId: user.clinicId };
    if (q) {
      const d = onlyDigits(q);
      where.OR = [{ fullName: { contains: q, mode: "insensitive" } }, ...(d.length >= 3 ? [{ cpf: { contains: d } }] : []), ...(/^\d{1,7}$/.test(q) ? [{ recordNumber: Number(q) }] : [])];
    }
    const patients = await db.patient.findMany({ where, orderBy: q ? { fullName: "asc" } : { updatedAt: "desc" }, take: 24, select: { id: true, fullName: true, recordNumber: true } });
    return (
      <>
        <PageHeader title="Novo documento" subtitle={kind ? `${DOC_META[kind].label}: escolha o paciente.` : "Escolha o paciente."} actions={<LinkButton href="/documentos" icon={ArrowLeft} variant="fantasma">Documentos</LinkButton>} />
        <Panel>
          <form className="mb-5 flex max-w-xl gap-2" role="search">
            {kind && <input type="hidden" name="tipo" value={kind} />}
            <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-linha px-4 focus-within:border-marca">
              <Search size={17} className="text-tinta-3" aria-hidden /><span className="sr-only">Buscar paciente</span>
              <input name="q" defaultValue={q} autoFocus placeholder="Nome, CPF ou nº do prontuário" className="min-w-0 flex-1 bg-transparent text-corpo outline-none" />
            </label>
            <button className="h-11 rounded-full bg-acao px-5 text-corpo text-acao-texto">Buscar</button>
          </form>
          {!q && patients.length > 0 && <p className="mb-2 text-apoio text-tinta-3">Atualizados recentemente</p>}
          {patients.length === 0 ? (
            <EmptyState icon={Search} title={q ? "Nenhum paciente encontrado" : "Nenhum paciente cadastrado"} action={!q ? <LinkButton href="/pacientes/novo" variant="primario">Cadastrar paciente</LinkButton> : undefined} />
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {patients.map((p) => (
                <li key={p.id}>
                  <Link href={qs({ paciente: p.id })} className="flex items-center gap-3 rounded-2xl border border-linha p-3 hover:border-linha-forte hover:shadow-card">
                    <Avatar name={p.fullName} size={34} />
                    <span><span className="block text-corpo">{p.fullName}</span><span className="num text-legenda text-tinta-3">nº {p.recordNumber}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </>
    );
  }

  const patient = await db.patient.findFirst({
    where: { id: sp.paciente, clinicId: user.clinicId },
    include: { guardians: { orderBy: [{ isTreatmentResponsible: "desc" }, { createdAt: "asc" }], take: 1 } },
  });
  if (!patient) notFound();
  const patientLine = (
    <span className="inline-flex items-center gap-2">
      Paciente: <Link href={`/pacientes/${patient.id}`} className="text-tinta-1 hover:underline">{patient.fullName}</Link>
      <Link href={qs({ paciente: undefined })} className="alvo text-apoio text-marca hover:underline">trocar</Link>
    </span>
  );

  // 2) tipo
  if (!kind) {
    const groups = ["Clínicos", "Termos", "Administrativos"] as const;
    return (
      <>
        <PageHeader title="Novo documento" subtitle={patientLine} actions={<LinkButton href="/documentos" icon={ArrowLeft} variant="fantasma">Documentos</LinkButton>} />
        <div className="space-y-4">
          {groups.map((g) => {
            const Icon = GROUP_ICON[g];
            return (
              <Panel key={g}>
                <h2 className="mb-3 flex items-center gap-2 text-titulo font-medium"><Icon size={17} className="text-marca" aria-hidden /> {g}</h2>
                <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {DOC_KINDS.filter((k) => DOC_META[k].group === g).map((k) => (
                    <li key={k}>
                      <Link href={DOC_META[k].layout === "quote" ? `/pacientes/${sp.paciente}/tratamentos` : qs({ tipo: k })} className="block h-full rounded-2xl border border-linha p-3.5 hover:border-linha-forte hover:shadow-card">
                        <span className="flex items-center gap-2 text-corpo text-tinta-1"><FileText size={15} className="text-marca" aria-hidden /> {DOC_META[k].label}</span>
                        <span className="mt-1 block text-apoio text-tinta-3">{DOC_META[k].description}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Panel>
            );
          })}
        </div>
      </>
    );
  }

  // 3) formulário
  const meta = DOC_META[kind];
  const [professional, locations, templates] = await Promise.all([
    signingProfessional(user),
    db.location.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: [{ isDefault: "desc" }, { name: "asc" }] }),
    meta.layout === "letterhead" ? db.documentTemplate.findMany({ where: { clinicId: user.clinicId, type: kind }, orderBy: [{ isDefault: "desc" }, { name: "asc" }] }) : Promise.resolve([]),
  ]);
  if (!professional) {
    return (
      <>
        <PageHeader title={meta.label} subtitle={patientLine} />
        <Alert tone="aviso">{missingCroMessage(user)}{user.role === "OWNER" && <> <Link className="alvo underline" href="/configuracoes">Abrir Configurações</Link></>}</Alert>
      </>
    );
  }
  const chosen = sp.modelo === "padrao" ? null : templates.find((t) => t.id === sp.modelo) ?? templates.find((t) => t.isDefault) ?? null;
  const defaultLocation = locations[0];
  const body = fillTemplate(
    chosen?.body ?? DEFAULT_BODIES[kind as DocKind],
    {
      patient: { fullName: patient.fullName, sex: patient.sex, cpf: patient.cpf, rg: patient.rg, address: patientAddress(patient) },
      guardian: patient.guardians[0]?.name ?? null,
      professional: { name: professional.displayName, cro: `CRO-${professional.croUf} ${professional.cro}` },
      city: defaultLocation?.city ?? "[cidade]",
      date: new Date(),
    },
    formatMoney,
    numberToWordsBRL,
  );

  // Registro de exames: a lista já vem dos anexos do prontuário, pronta para revisar
  const exams = kind === "EXAM_REGISTRY" ? await db.storedFile.findMany({ where: { clinicId: user.clinicId, patientId: patient.id, kind: { in: CLINICAL_KINDS }, archivedAt: null }, orderBy: [{ takenAt: "asc" }, { createdAt: "asc" }] }) : [];
  const list = exams.map((f) => `• ${f.takenAt ? formatDateOnly(f.takenAt) : formatDate(f.createdAt)}: ${FILE_KIND_LABEL[f.kind]}${f.notes ? ` – ${f.notes.replace(/\s+/g, " ")}` : ""}`).join("\n");
  const finalBody = list ? body.replace("[lista de exames]", list) : body;

  // Mesmo tipo já emitido hoje: avisa, sem impedir
  const repeated = await db.document.findFirst({ where: { clinicId: user.clinicId, patientId: patient.id, type: kind, status: { not: "VOIDED" }, issuedAt: { gte: dayBounds().start } }, orderBy: { issuedAt: "desc" }, select: { id: true, issuedAt: true } });

  return (
    <>
      <PageHeader
        title={meta.label}
        subtitle={patientLine}
        actions={<LinkButton href={qs({ tipo: undefined, modelo: undefined })} icon={ArrowLeft} variant="fantasma">Outro tipo</LinkButton>}
      />
      {meta.layout === "letterhead" && (
        <div className="mb-4 flex flex-wrap items-center gap-1.5 text-apoio">
          <span className="mr-1 text-tinta-3">Modelo de texto:</span>
          {[{ id: "padrao", name: "Padrão do sistema" }, ...templates].map((t) => {
            const active = t.id === "padrao" ? !chosen : chosen?.id === t.id;
            return (
              <Link key={t.id} href={qs({ modelo: t.id })} className={chipClass(active)}>
                {t.name}
              </Link>
            );
          })}
          <Link href={`/documentos/modelos?novo=${kind}`} className="alvo ml-1 text-marca hover:underline">Criar modelo</Link>
        </div>
      )}
      {repeated && (
        <div className="mb-4"><Alert tone="aviso">Este paciente já tem um documento deste tipo emitido hoje, às {formatTime(repeated.issuedAt)}. <Link className="alvo underline" href={`/documentos/${repeated.id}`}>Abrir o que já existe</Link></Alert></div>
      )}
      {locations.length === 0 && meta.layout === "letterhead" && (
        <div className="mb-4"><Alert tone="aviso">Cadastre um local de atendimento em <Link className="alvo underline" href="/configuracoes/locais">Configurações › Locais</Link>: o endereço vai no rodapé do documento.</Alert></div>
      )}
      <DocumentForm
        key={`${kind}-${chosen?.id ?? "padrao"}`}
        kind={kind}
        patientId={patient.id}
        initialBody={finalBody}
        initialAmount={/^\d{1,9}(\.\d{1,2})?$/.test(sp.valor ?? "") ? Number(sp.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 }) : undefined}
        locations={locations.map((l) => ({ id: l.id, label: `${l.name} – ${l.street}${l.number ? `, ${l.number}` : ""}, ${l.city}` }))}
        hasLogo={Boolean(professional.logoFileId)}
      />
    </>
  );
}
