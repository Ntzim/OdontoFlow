import type { Metadata } from "next";
import Link from "next/link";
import { FileText, FilePlus2, Search, LibraryBig } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { formatDateTime } from "@/lib/format";
import { DOC_KINDS, DOC_META, DOC_STATUS_LABEL, docStatus, isDocKind } from "@/lib/documents";
import { Badge, EmptyState, LinkButton, PageHeader, Panel, Table, Td, Th, buttonClass, chipClass } from "@/components/ui";
import { FilterSheet } from "@/components/sheet";
import { Pagination } from "@/components/pagination";
import type { Prisma } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Documentos" };
const PER_PAGE = 25;
const STATUSES = ["ISSUED", "SIGNED", "VOIDED"] as const;

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ q?: string; tipo?: string; situacao?: string; pagina?: string }> }) {
  const user = await requireUser("documents.read");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const tipo = isDocKind(sp.tipo) ? sp.tipo : undefined;
  const situacao = STATUSES.find((s) => s === sp.situacao);
  const page = Math.max(1, Number(sp.pagina) || 1);
  const where: Prisma.DocumentWhereInput = { clinicId: user.clinicId };
  if (tipo) where.type = tipo;
  if (situacao) where.status = situacao;
  if (q) where.patient = { fullName: { contains: q, mode: "insensitive" } };
  const [total, docs] = await Promise.all([
    db.document.count({ where }),
    db.document.findMany({
      where,
      orderBy: { issuedAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      select: { id: true, type: true, title: true, status: true, issuedAt: true, patient: { select: { id: true, fullName: true, recordNumber: true } } },
    }),
  ]);
  const link = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, tipo, situacao, ...patch })) if (v) p.set(k, v);
    return `/documentos${p.size ? `?${p}` : ""}`;
  };
  const chip = (label: string, value: string | undefined) => (
    <Link key={label} href={link({ situacao: value, pagina: undefined })} className={chipClass(situacao === value)}>{label}</Link>
  );
  const canIssue = can(user.role, "documents.issue");

  return (
    <>
      <PageHeader
        title="Documentos"
        hint="Atestados, receituários, termos, contratos e prontuários emitidos. Cada PDF fica guardado com a sua impressão digital (SHA-256)."
        actions={canIssue ? (
          <>
            <LinkButton href="/documentos/modelos" icon={LibraryBig}>Modelos</LinkButton>
            <LinkButton href="/documentos/novo" variant="primario" icon={FilePlus2}>Novo documento</LinkButton>
          </>
        ) : undefined}
      />
      <Panel>
        <form className="mb-5 flex flex-wrap items-center gap-2" role="search">
          {situacao && <input type="hidden" name="situacao" value={situacao} />}
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-linha px-3.5 focus-within:border-marca sm:min-w-56 xl:max-w-sm">
            <Search size={16} className="text-tinta-3" aria-hidden /><span className="sr-only">Paciente</span>
            <input name="q" defaultValue={q} placeholder="Nome do paciente" enterKeyHint="search" className="min-w-0 flex-1 bg-transparent text-corpo outline-none" />
          </label>
          <FilterSheet title="Filtrar documentos" active={[tipo && DOC_META[tipo].label, situacao && DOC_STATUS_LABEL[situacao]].filter(Boolean).join(" · ") || undefined} clear={link({ tipo: undefined, situacao: undefined, pagina: undefined })}>
            <div className="flex gap-2 max-sm:order-2 max-sm:flex-col">
              <label className="text-apoio text-tinta-2 sm:sr-only" htmlFor="tipo">Tipo</label>
              <select id="tipo" name="tipo" defaultValue={tipo ?? ""} className="campo !h-10 sm:!w-auto sm:!rounded-full">
                <option value="">Todos os tipos</option>
                {DOC_KINDS.map((k) => <option key={k} value={k}>{DOC_META[k].label}</option>)}
              </select>
              <button className={buttonClass("suave", "md", "max-sm:mt-2")}>Filtrar</button>
            </div>
            <div className="flex flex-wrap gap-1.5 sm:w-full sm:pt-1 xl:ml-auto xl:w-auto xl:pt-0">{chip("Todos", undefined)}{STATUSES.map((s) => chip(DOC_STATUS_LABEL[s], s))}</div>
          </FilterSheet>
        </form>
        {docs.length === 0 ? (
          <EmptyState icon={FileText} title={q || tipo || situacao ? "Nenhum documento encontrado" : "Nenhum documento emitido ainda"} action={canIssue && !(q || tipo || situacao) ? <LinkButton href="/documentos/novo" variant="primario" icon={FilePlus2}>Emitir o primeiro</LinkButton> : undefined}>
            {q || tipo || situacao ? "Ajuste os filtros." : "Os documentos emitidos aparecem aqui e no prontuário de cada paciente."}
          </EmptyState>
        ) : (
          <>
            <Table cards main={1}>
              <thead><tr><Th>Emitido em</Th><Th>Documento</Th><Th>Paciente</Th><Th>Situação</Th></tr></thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={d.id} className="hover:bg-hover">
                    <Td className="num whitespace-nowrap text-tinta-2">{formatDateTime(d.issuedAt)}</Td>
                    <Td>
                      <Link href={`/documentos/${d.id}`} className="text-tinta-1 hover:underline">{d.title}</Link>
                      {DOC_META[d.type as keyof typeof DOC_META]?.label !== d.title && <span className="block text-legenda text-tinta-3">{DOC_META[d.type as keyof typeof DOC_META]?.label ?? d.type}</span>}
                    </Td>
                    <Td><Link href={`/pacientes/${d.patient.id}/documentos`} className="hover:underline">{d.patient.fullName}</Link><span className="num block text-legenda text-tinta-3">nº {d.patient.recordNumber}</span></Td>
                    <Td><Badge tone={docStatus(d).tone}>{docStatus(d).label}</Badge></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} total={total} href={(n) => link({ pagina: String(n) })} />
          </>
        )}
      </Panel>
    </>
  );
}
