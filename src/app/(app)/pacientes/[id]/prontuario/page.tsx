import type { Metadata } from "next";
import Link from "next/link";
import { FileUser, Stethoscope, ListChecks, FilePlus2, Lock, PencilLine, Trash2, CornerDownRight, ShieldCheck, Fingerprint, Printer } from "lucide-react";
import { requireUser } from "@/server/auth";
import { formDrafts, storedDraft } from "@/server/drafts";
import { evolutionDraftHref, evolutionDraftKey, parseDraftKey } from "@/lib/drafts";
import { getPatient } from "@/server/patients";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { CLINICAL_EXAM_SPEC } from "@/lib/clinical-forms";
import { fmtQty } from "@/lib/inventory";
import { acknowledgeEvolutionAction, discardAutoDraftAction, discardDraftAction } from "@/server/actions/clinical";
import { formatCpf, formatDateOnly, formatDateTime, formatPhone } from "@/lib/format";
import { Badge, EmptyState, LinkButton, Panel, PanelHeader, cx } from "@/components/ui";
import { ClinicalFormEditor } from "@/components/clinical/clinical-form-editor";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { EvolutionForm, type EvolutionDraft } from "@/components/clinical/evolution-form";
import type { Prisma } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Prontuário" };

function nowLocalInput() {
  // "2026-12-14T15:30" no fuso de São Paulo
  return new Date().toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 16).replace(" ", "T");
}
function toLocalInput(d: Date) {
  return d.toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 16).replace(" ", "T");
}

export default async function ChartPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ consulta?: string; nova?: string; editar?: string; corrigir?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser("clinical.read");
  const p = await getPatient(user, id);
  const canWrite = can(user.role, "clinical.write");

  const [professional, exam, evolutions, procedures, users, drafts] = await Promise.all([
    db.professional.findFirst({ where: { clinicId: user.clinicId, ...(user.professionalId ? { id: user.professionalId } : {}) } }),
    db.clinicalForm.findFirst({ where: { patientId: id, type: "CLINICAL_EXAM" }, orderBy: { version: "desc" } }),
    db.evolution.findMany({ where: { patientId: id }, orderBy: [{ performedAt: "desc" }, { createdAt: "desc" }], include: { professional: { select: { displayName: true, cro: true, croUf: true } }, stockMovements: { where: { type: "OUT" }, select: { quantity: true, product: { select: { name: true, unit: true } }, lot: { select: { lot: true } } } } } }),
    db.procedure.findMany({ where: { clinicId: user.clinicId, active: true }, select: { name: true }, orderBy: { name: "asc" } }),
    db.user.findMany({ where: { clinicId: user.clinicId }, select: { id: true, name: true } }),
    canWrite ? formDrafts(user.id, id) : [],
  ]);
  const who = (uid: string | null) => users.find((u) => u.id === uid)?.name ?? "—";
  const location = await db.location.findFirst({ where: { clinicId: user.clinicId, active: true }, orderBy: { isDefault: "desc" } });
  const responsible = p.guardians.find((g) => g.isTreatmentResponsible);

  // Formulário de evolução: nova, edição de rascunho ou correção de uma finalizada
  const editing = sp.editar ? evolutions.find((e) => e.id === sp.editar && e.status === "DRAFT") : undefined;
  const amending = sp.corrigir ? evolutions.find((e) => e.id === sp.corrigir && e.status === "FINALIZED") : undefined;
  const showForm = canWrite && (sp.nova === "1" || !!editing || !!amending);
  // Vinda da agenda: o procedimento da consulta já entra preenchido
  const appointment = sp.nova === "1" && sp.consulta ? await db.appointment.findFirst({ where: { id: sp.consulta, patientId: id, clinicId: user.clinicId }, select: { id: true, title: true, procedure: { select: { name: true } } } }) : null;
  const draftKey = editing ? evolutionDraftKey("edit", editing.id) : amending ? evolutionDraftKey("amend", amending.id) : evolutionDraftKey("new", appointment?.id);
  // O que ficou no meio e não está aberto agora
  const pending = drafts.filter((d) => {
    const k = parseDraftKey(d.key);
    if (k?.type !== "evolution" || (showForm && d.key === draftKey)) return false;
    return k.mode === "new" || evolutions.some((e) => e.id === k.ref && e.status === (k.mode === "edit" ? "DRAFT" : "FINALIZED"));
  });
  const s = (v: string | null) => v ?? "";
  const draft: EvolutionDraft = editing ?? amending
    ? {
        id: editing?.id,
        amendsId: amending?.id,
        performedAt: editing ? toLocalInput(editing.performedAt) : nowLocalInput(),
        procedure: (editing ?? amending)!.procedure,
        teeth: s((editing ?? amending)!.teeth),
        materials: s((editing ?? amending)!.materials),
        anesthetics: s((editing ?? amending)!.anesthetics),
        description: s((editing ?? amending)!.description),
        complications: s((editing ?? amending)!.complications),
        instructions: s((editing ?? amending)!.instructions),
        notes: s((editing ?? amending)!.notes),
      }
    : { performedAt: nowLocalInput(), procedure: appointment?.procedure?.name ?? appointment?.title ?? "", teeth: "", materials: "", anesthetics: "", description: "", complications: "", instructions: "", notes: "" };

  const amendmentsOf = (eid: string) => evolutions.filter((e) => e.amendsId === eid);
  const roots = evolutions.filter((e) => !e.amendsId);

  const line = (label: string, value?: string | null) => (
    <div className="flex gap-2 border-b border-dashed border-linha py-1.5 text-corpo last:border-0">
      <dt className="shrink-0 text-tinta-3">{label}</dt>
      <dd className="min-w-0 flex-1 text-tinta-1">{value || <span className="text-tinta-3">—</span>}</dd>
    </div>
  );

  return (
    <div className="space-y-4">
      <Panel>
        <PanelHeader icon={FileUser} title="Ficha clínica" subtitle="Montada automaticamente a partir do cadastro e das configurações profissionais." action={
          <div className="flex flex-wrap justify-end gap-1.5">
            <LinkButton href={`/pacientes/${id}/dados`} size="sm" variant="fantasma" icon={PencilLine}>Editar cadastro</LinkButton>
            {can(user.role, "documents.issue") && <LinkButton href={`/documentos/novo?paciente=${id}&tipo=CHART`} size="sm" icon={Printer}>Gerar PDF</LinkButton>}
          </div>
        } />
        <div className="grid gap-6 lg:grid-cols-3">
          <div>
            <p className="mb-2 text-legenda font-medium tracking-wide text-marca uppercase">Identificação do profissional</p>
            <dl>
              {line("Nome", professional?.fullName)}
              {line("Título", professional?.title)}
              {line("CRO", professional ? `${professional.croUf} nº ${professional.cro}` : null)}
              {line("Endereço", location ? `${location.street}${location.number ? `, ${location.number}` : ""}${location.complement ? ` – ${location.complement}` : ""}, ${location.city} – ${location.state}` : null)}
            </dl>
          </div>
          <div>
            <p className="mb-2 text-legenda font-medium tracking-wide text-marca uppercase">Paciente · prontuário nº {p.recordNumber}</p>
            <dl>
              {line("Nome", p.fullName)}
              {line("RG / CPF", [p.rg && `${p.rg}${p.rgIssuer ? ` ${p.rgIssuer}` : ""}`, p.cpf && formatCpf(p.cpf)].filter(Boolean).join(" · "))}
              {line("Nascimento", [formatDateOnly(p.birthDate), p.sex].filter(Boolean).join(" · "))}
              {line("Naturalidade", [p.birthplace, p.nationality].filter(Boolean).join(" · "))}
              {line("Estado civil / profissão", [p.maritalStatus, p.occupation].filter(Boolean).join(" · "))}
              {line("Endereço", [p.street && `${p.street}${p.number ? `, ${p.number}` : ""}`, p.district, p.city && `${p.city}${p.state ? ` – ${p.state}` : ""}`].filter(Boolean).join(", "))}
              {line("End. profissional", p.workAddress)}
            </dl>
          </div>
          <div>
            <p className="mb-2 text-legenda font-medium tracking-wide text-marca uppercase">Convênio e responsável</p>
            <dl>
              {line("Indicado por", p.referredBy ?? p.source)}
              {line("Convênio", p.insurance ? `${p.insurance}${p.insuranceNumber ? ` · nº ${p.insuranceNumber}` : ""}` : "Particular")}
              {line("CD anterior", p.previousDentist)}
              {line("Atendido em", formatDateOnly(p.firstVisitAt))}
              {line("Responsável", responsible ? `${responsible.name}${responsible.kinship ? ` (${responsible.kinship})` : ""}` : p.guardians.length ? null : "O próprio paciente")}
              {responsible && line("RG / CPF", [responsible.rg, responsible.cpf && formatCpf(responsible.cpf)].filter(Boolean).join(" · "))}
              {responsible && line("Contato", formatPhone(responsible.phone))}
            </dl>
          </div>
        </div>
      </Panel>

      <Panel id="exame">
        <PanelHeader icon={Stethoscope} title="Exame clínico" subtitle={exam ? `Versão ${exam.version} · ${formatDateTime(exam.createdAt)} · ${who(exam.createdById)}` : "Campos abertos: registre do seu jeito."} />
        <ClinicalFormEditor key={exam?.id ?? "novo"} spec={CLINICAL_EXAM_SPEC} patientId={id} initial={(exam?.data as Record<string, unknown>) ?? null} canWrite={canWrite} defaultDeclaredBy="" autosave base={exam?.id ?? ""} stored={storedDraft(drafts, "CLINICAL_EXAM")} />
      </Panel>

      <Panel id="evolucoes">
        <PanelHeader
          icon={ListChecks}
          title="Evolução e intercorrências do tratamento"
          subtitle="Cada atendimento é um registro independente, com data, hora e autor."
          action={canWrite && !showForm ? <LinkButton href="?nova=1#nova-evolucao" size="sm" variant="primario" icon={FilePlus2}>Nova evolução</LinkButton> : undefined}
        />

        {pending.length > 0 && (
          <ul className="mb-4 space-y-2">
            {pending.map((d) => {
              const mode = (parseDraftKey(d.key) as { mode: string }).mode;
              return (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-aviso-suave px-4 py-3 text-corpo text-tinta-1">
                  <p className="min-w-[min(100%,16rem)] flex-1">{mode === "edit" ? "Edição de rascunho" : mode === "amend" ? "Correção de evolução" : "Nova evolução"} começada e não salva{(d.data as { procedure?: string }).procedure ? <>: <b className="font-medium">{(d.data as { procedure?: string }).procedure}</b></> : ""} <span className="num text-apoio text-tinta-2">({formatDateTime(d.updatedAt)})</span></p>
                  <div className="flex flex-wrap items-center gap-2">
                    <LinkButton href={evolutionDraftHref(d.key)!} size="sm" icon={PencilLine}>Continuar</LinkButton>
                    <form action={discardAutoDraftAction}>
                      <input type="hidden" name="id" value={d.id} />
                      <ConfirmSubmit title="Descartar o que foi digitado?" description="Esse texto ainda não faz parte do prontuário e não poderá ser recuperado." confirm="Descartar" className="inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-apoio text-erro hover:bg-erro-suave pointer-coarse:min-h-11"><Trash2 size={13} aria-hidden /> Descartar</ConfirmSubmit>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {showForm && (
          <div id="nova-evolucao" className="mb-6 rounded-[22px] border border-marca/40 bg-marca-suave/30 p-4 sm:p-5">
            <p className="mb-4 text-corpo text-tinta-1">{editing ? "Editar rascunho" : amending ? `Correção da evolução de ${formatDateTime(amending.performedAt)}` : "Nova evolução"}</p>
            <EvolutionForm key={draftKey} draftKey={draftKey} base={editing?.updatedAt.toISOString() ?? ""} stored={storedDraft(drafts, draftKey)} patientId={id} draft={draft} procedures={procedures.map((x) => x.name)} mode={editing ? "edit" : amending ? "amend" : "new"} />
          </div>
        )}

        {roots.length === 0 ? (
          !showForm && <EmptyState icon={ListChecks} title="Nenhuma evolução registrada">Registre cada atendimento aqui. É a base da linha do tempo e do prontuário impresso.</EmptyState>
        ) : (
          <ol className="space-y-3">
            {roots.map((e) => (
              <li key={e.id}>
                <EvolutionCard e={e} who={who} canWrite={canWrite} patientName={responsible?.name ?? p.fullName} />
                {amendmentsOf(e.id).map((a) => (
                  <div key={a.id} className="mt-2 ml-4 flex gap-2 sm:ml-8">
                    <CornerDownRight size={16} className="mt-4 shrink-0 text-tinta-3" aria-hidden />
                    <div className="min-w-0 flex-1"><EvolutionCard e={a} who={who} canWrite={canWrite} patientName={responsible?.name ?? p.fullName} amendment /></div>
                  </div>
                ))}
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </div>
  );
}

type Evo = Prisma.EvolutionGetPayload<{ include: { professional: { select: { displayName: true; cro: true; croUf: true } }; stockMovements: { select: { quantity: true; product: { select: { name: true; unit: true } }; lot: { select: { lot: true } } } } } }>;

function EvolutionCard({ e, who, canWrite, patientName, amendment }: { e: Evo; who: (id: string | null) => string; canWrite: boolean; patientName: string; amendment?: boolean }) {
  const final = e.status === "FINALIZED";
  const row = (label: string, v: string | null) => (v ? <div><dt className="text-legenda text-tinta-3">{label}</dt><dd className="text-corpo whitespace-pre-line text-tinta-1">{v}</dd></div> : null);
  return (
    <article id={`evolucao-${e.id}`} className={cx("scroll-mt-28 rounded-[20px] border p-4 sm:p-5", final ? "border-linha bg-superficie" : "border-dashed border-aviso/60 bg-aviso-suave/30")}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-titulo text-tinta-1">{amendment && <span className="text-tinta-3">Correção · </span>}{e.procedure}</p>
          <p className="num text-apoio text-tinta-3">
            {formatDateTime(e.performedAt)}{e.teeth ? ` · dentes ${e.teeth}` : ""} · {e.professional ? `${e.professional.displayName} (CRO-${e.professional.croUf} ${e.professional.cro})` : who(e.createdById)}
          </p>
        </div>
        {final ? <Badge tone="ok"><Lock size={11} aria-hidden /> Finalizada</Badge> : <Badge tone="aviso"><PencilLine size={11} aria-hidden /> Rascunho</Badge>}
      </header>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        {row("Descrição técnica", e.description)}
        {row("Materiais", e.materials)}
        {row("Anestésico", e.anesthetics)}
        {row("Baixas no estoque", e.stockMovements.map((m) => `${m.product.name}: ${fmtQty(m.quantity)} ${m.product.unit}${m.lot?.lot ? ` (lote ${m.lot.lot})` : ""}`).join("\n") || null)}
        {row("Intercorrências", e.complications)}
        {row("Orientações", e.instructions)}
        {row("Observações", e.notes)}
      </dl>
      <footer className="mt-4 flex flex-wrap items-center gap-2 border-t border-linha pt-3 text-apoio">
        {final ? (
          <>
            <span className="inline-flex items-center gap-1 text-tinta-3" title={`SHA-256: ${e.contentHash}`}>
              <Fingerprint size={13} className="shrink-0" aria-hidden /> Finalizada em {formatDateTime(e.finalizedAt)} por {who(e.finalizedById)} · integridade {e.contentHash?.slice(0, 10)}…
            </span>
            {e.patientAckAt ? (
              <Badge tone="agua" className="whitespace-normal"><ShieldCheck size={11} className="shrink-0" aria-hidden /> Ciência de {e.patientAckBy} em {formatDateTime(e.patientAckAt)}</Badge>
            ) : (
              canWrite && (
                <form action={acknowledgeEvolutionAction} className="flex flex-wrap items-center gap-1.5">
                  <input type="hidden" name="id" value={e.id} />
                  <input name="by" defaultValue={patientName} aria-label="Nome de quem tomou ciência" className="campo !h-9 !w-48 !py-1 text-apoio" />
                  <button className="min-h-9 rounded-full bg-agua-suave px-3 py-1 whitespace-nowrap text-agua-tinta hover:brightness-95 pointer-coarse:min-h-11">Registrar ciência</button>
                </form>
              )
            )}
            <span className="flex-1" />
            {canWrite && <Link href={`?corrigir=${e.id}#nova-evolucao`} className="inline-flex items-center rounded-full px-3 py-1 text-tinta-2 hover:bg-hover pointer-coarse:min-h-11">Registrar correção</Link>}
          </>
        ) : (
          canWrite && (
            <>
              <span className="text-tinta-3">Criado em {formatDateTime(e.createdAt)} por {who(e.createdById)}</span>
              <span className="flex-1" />
              <Link href={`?editar=${e.id}#nova-evolucao`} className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-tinta-2 hover:bg-hover pointer-coarse:min-h-11"><PencilLine size={13} /> Continuar</Link>
              <form action={discardDraftAction}>
                <input type="hidden" name="id" value={e.id} />
                <ConfirmSubmit title="Descartar este rascunho?" description="O rascunho sai da lista de evoluções. O descarte fica registrado na auditoria." confirm="Descartar" className="inline-flex min-h-8 items-center gap-1 rounded-full px-3 py-1 text-erro hover:bg-erro-suave pointer-coarse:min-h-11"><Trash2 size={13} aria-hidden /> Descartar rascunho</ConfirmSubmit>
              </form>
            </>
          )
        )}
      </footer>
    </article>
  );
}
