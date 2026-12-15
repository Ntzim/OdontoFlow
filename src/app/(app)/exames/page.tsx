import type { Metadata } from "next";
import { ImageIcon, Search } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { todayLocal } from "@/lib/agenda";
import { CLINICAL_KINDS, FILE_KINDS, isClinicalKind } from "@/lib/files";
import { LinkButton, EmptyState, PageHeader, Panel, PanelHeader } from "@/components/ui";
import { FilterSheet } from "@/components/sheet";
import { Pagination } from "@/components/pagination";
import { FileGrid } from "@/components/files/file-grid";
import { ExamPatientPicker } from "@/components/files/exam-patient-picker";
import { UploadForm } from "@/components/files/forms";
import type { Prisma } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Exames e imagens" };
const PER_PAGE = 24;

export default async function FilesPage({ searchParams }: { searchParams: Promise<{ q?: string; tipo?: string; arquivados?: string; pagina?: string; paciente?: string }> }) {
  const user = await requireUser("clinical.read");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const tipo = isClinicalKind(sp.tipo) ? sp.tipo : undefined;
  const archived = sp.arquivados === "1";
  const page = Math.max(1, Number(sp.pagina) || 1);
  const where: Prisma.StoredFileWhereInput = { clinicId: user.clinicId, patientId: { not: null }, kind: tipo ?? { in: CLINICAL_KINDS }, archivedAt: archived ? { not: null } : null };
  if (q) where.OR = [{ patient: { fullName: { contains: q, mode: "insensitive" } } }, { originalName: { contains: q, mode: "insensitive" } }, { notes: { contains: q, mode: "insensitive" } }];
  const canWrite = can(user.role, "files.write");
  const [total, files, target] = await Promise.all([
    db.storedFile.count({ where }),
    db.storedFile.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { patient: { select: { fullName: true } } } }),
    canWrite && sp.paciente ? db.patient.findFirst({ where: { id: sp.paciente, clinicId: user.clinicId }, select: { id: true, fullName: true } }) : null,
  ]);
  const href = (n: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, tipo, arquivados: archived ? "1" : undefined, pagina: String(n) })) if (v) p.set(k, v);
    return `/exames?${p}`;
  };
  const filtered = q || tipo || archived;

  return (
    <>
      <PageHeader title="Exames e imagens" hint="Radiografias, fotos, laudos e modelos, guardados em área privada. O arquivo original nunca é alterado." />
      <div className={canWrite ? "grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]" : ""}>
        <Panel className="min-w-0">
          <form role="search" className="mb-5 flex flex-wrap items-center gap-2">
            <label className="flex h-10 min-w-0 flex-1 sm:min-w-52 items-center gap-2 rounded-full border border-linha px-3.5 focus-within:border-marca">
              <Search size={16} className="text-tinta-3" aria-hidden /><span className="sr-only">Busca</span>
              <input name="q" defaultValue={q} placeholder="Paciente, arquivo ou observação" className="min-w-0 flex-1 bg-transparent text-corpo outline-none" />
            </label>
            <FilterSheet title="Filtrar exames" active={[FILE_KINDS.find((k) => k.key === tipo)?.label, archived && "arquivados"].filter(Boolean).join(" · ") || undefined} clear={`/exames${q ? `?q=${encodeURIComponent(q)}` : ""}`}>
            <select name="tipo" aria-label="Tipo" defaultValue={tipo ?? ""} className="campo !h-10 sm:!w-auto sm:!rounded-full"><option value="">Todos os tipos</option>{FILE_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}</select>
            <label className="flex items-center gap-2 text-apoio text-tinta-2 pointer-coarse:min-h-11"><input type="checkbox" name="arquivados" value="1" defaultChecked={archived} /> Arquivados</label>
            <button className="h-10 rounded-full bg-acao-suave px-4 text-corpo text-acao">Filtrar</button>
            </FilterSheet>
          </form>
          {files.length === 0 ? (
            <EmptyState icon={ImageIcon} title={filtered ? "Nada neste filtro" : "Nenhum exame anexado"}>{filtered ? "Ajuste a busca ou os filtros." : "Escolha um paciente em “Anexar exame” para começar."}</EmptyState>
          ) : (
            <>
              <FileGrid files={files} />
              <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} total={total} href={href} />
            </>
          )}
        </Panel>
        {canWrite && (
          <aside>
            <Panel>
              <PanelHeader title="Anexar exame" subtitle={target ? target.fullName : "Primeiro, escolha o paciente"} action={target ? <LinkButton href="/exames" size="sm" variant="fantasma">Trocar</LinkButton> : undefined} />
              {target ? <UploadForm key={target.id} patientId={target.id} today={todayLocal()} /> : <ExamPatientPicker />}
            </Panel>
          </aside>
        )}
      </div>
    </>
  );
}
