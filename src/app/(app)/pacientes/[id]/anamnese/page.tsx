import type { Metadata } from "next";
import Link from "next/link";
import { HeartPulse, ClipboardCheck, History } from "lucide-react";
import { requireUser } from "@/server/auth";
import { formDrafts, storedDraft } from "@/server/drafts";
import { getPatient } from "@/server/patients";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { ANAMNESIS_SPEC, DENTAL_INQUIRY_SPEC } from "@/lib/clinical-forms";
import { formatDateTime } from "@/lib/format";
import { Alert, Panel, PanelHeader, cx } from "@/components/ui";
import { ClinicalFormEditor } from "@/components/clinical/clinical-form-editor";

export const metadata: Metadata = { title: "Anamnese" };

async function versions(patientId: string, type: "ANAMNESIS" | "DENTAL_INQUIRY") {
  return db.clinicalForm.findMany({ where: { patientId, type }, orderBy: { version: "desc" }, select: { id: true, version: true, createdAt: true, data: true, createdById: true } });
}

export default async function AnamnesisPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ anamnese?: string; inquerito?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser("clinical.read");
  const p = await getPatient(user, id);
  const canWrite = can(user.role, "clinical.write");
  const [anam, inq, users, drafts] = await Promise.all([versions(id, "ANAMNESIS"), versions(id, "DENTAL_INQUIRY"), db.user.findMany({ where: { clinicId: user.clinicId }, select: { id: true, name: true } }), canWrite ? formDrafts(user.id, id) : []]);
  const who = (uid: string | null) => users.find((u) => u.id === uid)?.name ?? "—";
  const responsible = p.guardians.find((g) => g.isTreatmentResponsible)?.name ?? p.fullName;

  const block = (
    key: "anamnese" | "inquerito",
    spec: typeof ANAMNESIS_SPEC,
    list: Awaited<ReturnType<typeof versions>>,
    icon: typeof HeartPulse,
  ) => {
    const requested = sp[key] ? Number(sp[key]) : null;
    const viewing = requested ? list.find((v) => v.version === requested) : list[0];
    const old = !!viewing && viewing.version !== list[0]?.version;
    return (
      <Panel id={key}>
        <PanelHeader
          icon={icon}
          title={spec.title}
          subtitle={list.length ? `Versão ${viewing?.version} · ${formatDateTime(viewing?.createdAt)} · ${who(viewing?.createdById ?? null)}` : "Ainda não preenchido"}
        />
        {list.length > 1 && (
          <details className="mb-5 rounded-2xl border border-linha px-4 py-2 text-apoio">
            <summary className="flex cursor-pointer items-center gap-2 py-1 text-tinta-2 pointer-coarse:min-h-11"><History size={14} aria-hidden /> Histórico de versões ({list.length})</summary>
            <ul className="mt-2 space-y-1 pb-2">
              {list.map((v) => (
                <li key={v.id}>
                  <Link href={`?${key}=${v.version}#${key}`} className={cx("flex justify-between rounded-xl px-3 py-1.5 hover:bg-hover", v.version === viewing?.version && "bg-acao-suave text-acao")}>
                    <span>Versão {v.version}{v.version === list[0].version ? " (atual)" : ""}</span>
                    <span className="text-tinta-3">{formatDateTime(v.createdAt)} · {who(v.createdById)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
        {old && <div className="mb-5"><Alert tone="info">Você está vendo a versão {viewing!.version}, que não é a atual. <Link className="underline" href={`?#${key}`}>Ver a versão atual</Link>. Salvar a partir daqui cria uma nova versão com este conteúdo.</Alert></div>}
        <ClinicalFormEditor key={viewing?.id ?? "novo"} spec={spec} patientId={id} initial={(viewing?.data as Record<string, unknown>) ?? null} canWrite={canWrite} defaultDeclaredBy={responsible} autosave={!old} base={list[0]?.id ?? ""} stored={old ? null : storedDraft(drafts, spec.type)} />
      </Panel>
    );
  };

  return (
    <div className="space-y-4">
      {block("anamnese", ANAMNESIS_SPEC, anam, HeartPulse)}
      {block("inquerito", DENTAL_INQUIRY_SPEC, inq, ClipboardCheck)}
    </div>
  );
}
