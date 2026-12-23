import type { Metadata } from "next";
import Link from "next/link";
import { Users, UserPlus, Search, RotateCcw, HeartHandshake, FileUp } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { todayDateOnly } from "@/server/alerts";
import { PATIENT_STATUS_LABEL, PATIENT_STATUS_TONE } from "@/lib/patient-schema";
import { ageFrom, formatCpf, formatDateOnly, formatPhone, onlyDigits } from "@/lib/format";
import { Avatar, Badge, EmptyState, LinkButton, PageHeader, Panel, Table, Td, Th, cx, chipClass } from "@/components/ui";
import { FilterSheet } from "@/components/sheet";
import { Pagination } from "@/components/pagination";
import type { Prisma } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Pacientes" };
const PER_PAGE = 20;

type SP = { q?: string; status?: string; filtro?: string; pagina?: string };

export default async function PatientsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser("patients.read");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.max(1, Number(sp.pagina) || 1);
  const status = sp.status && sp.status in PATIENT_STATUS_LABEL ? sp.status : undefined;
  const returns = sp.filtro === "retorno";

  const where: Prisma.PatientWhereInput = { clinicId: user.clinicId };
  if (status) where.status = status as never;
  if (returns) Object.assign(where, { nextReviewAt: { lte: todayDateOnly() }, status: { not: "INACTIVE" } });
  if (q) {
    const digits = onlyDigits(q);
    where.OR = [
      { fullName: { contains: q, mode: "insensitive" } },
      { socialName: { contains: q, mode: "insensitive" } },
      ...(digits.length >= 3 ? [{ cpf: { contains: digits } }, { phone: { contains: digits } }, { whatsapp: { contains: digits } }] : []),
      ...(/^\d{1,7}$/.test(q) ? [{ recordNumber: Number(q) }] : []),
    ];
  }

  const [total, patients, counts] = await Promise.all([
    db.patient.count({ where }),
    db.patient.findMany({
      where,
      orderBy: returns ? { nextReviewAt: "asc" } : { fullName: "asc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      select: { id: true, fullName: true, socialName: true, recordNumber: true, cpf: true, birthDate: true, whatsapp: true, phone: true, status: true, nextReviewAt: true, insurance: true },
    }),
    db.patient.groupBy({ by: ["status"], where: { clinicId: user.clinicId }, _count: true }),
  ]);
  const pages = Math.ceil(total / PER_PAGE);
  const countOf = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const all = counts.reduce((a, c) => a + c._count, 0);

  const link = (patch: Partial<SP>) => {
    const p = new URLSearchParams();
    const merged = { q, status, filtro: sp.filtro, ...patch };
    for (const [k, val] of Object.entries(merged)) if (val) p.set(k, String(val));
    const s = p.toString();
    return `/pacientes${s ? `?${s}` : ""}`;
  };

  const chip = (label: string, href: string, active: boolean, n?: number) => (
    <Link href={href} className={chipClass(active)}>
      {label}{n !== undefined && <span className={cx("num text-legenda", !active && "text-tinta-3")}>{n}</span>}
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Pacientes"
        hint="Cadastre uma vez; os dados alimentam prontuário, agenda, financeiro e documentos."
        actions={<><LinkButton href="/pacientes/relacionamento" icon={HeartHandshake}>Relacionamento</LinkButton>{can(user.role, "patients.write") && <><LinkButton href="/pacientes/importar" icon={FileUp}>Importar planilha</LinkButton><LinkButton href="/pacientes/novo" variant="primario" icon={UserPlus}>Novo paciente</LinkButton></>}</>}
      />
      <Panel>
        <div className="mb-5 flex flex-wrap items-center gap-2 sm:flex-col sm:items-stretch sm:gap-3 lg:flex-row lg:items-center lg:justify-between">
          <form className="flex min-w-0 flex-1 items-center gap-2 sm:w-full sm:max-w-md sm:flex-none lg:shrink" role="search">
            {status && <input type="hidden" name="status" value={status} />}
            {sp.filtro && <input type="hidden" name="filtro" value={sp.filtro} />}
            <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-linha bg-superficie px-3.5 focus-within:border-marca">
              <Search size={16} className="text-tinta-3" aria-hidden />
              <span className="sr-only">Buscar</span>
              <input name="q" defaultValue={q} placeholder="Nome, CPF, telefone ou nº do prontuário" className="min-w-0 flex-1 bg-transparent text-corpo outline-none placeholder:text-tinta-3" />
            </label>
            <button className="hidden h-10 sm:block rounded-full bg-acao-suave px-4 text-corpo text-acao">Buscar</button>
          </form>
          <FilterSheet title="Mostrar pacientes" active={returns ? "Retorno vencido" : status ? PATIENT_STATUS_LABEL[status as keyof typeof PATIENT_STATUS_LABEL] : undefined} clear={link({ status: undefined, filtro: undefined, pagina: undefined })}>
          <div className="flex flex-wrap gap-1.5">
            {chip("Todos", link({ status: undefined, filtro: undefined, pagina: undefined }), !status && !returns, all)}
            {chip("Em tratamento", link({ status: "IN_TREATMENT", filtro: undefined, pagina: undefined }), status === "IN_TREATMENT", countOf("IN_TREATMENT"))}
            {chip("Ativos", link({ status: "ACTIVE", filtro: undefined, pagina: undefined }), status === "ACTIVE", countOf("ACTIVE"))}
            {chip("Não iniciaram", link({ status: "LEAD", filtro: undefined, pagina: undefined }), status === "LEAD", countOf("LEAD"))}
            {chip("Alta", link({ status: "DISCHARGED", filtro: undefined, pagina: undefined }), status === "DISCHARGED", countOf("DISCHARGED"))}
            {chip("Retorno vencido", link({ filtro: "retorno", status: undefined, pagina: undefined }), returns)}
          </div>
          </FilterSheet>
        </div>

        {patients.length === 0 ? (
          q || status || returns ? (
            <EmptyState icon={returns ? RotateCcw : Search} title="Nenhum paciente encontrado" action={<LinkButton href="/pacientes" size="sm">Limpar filtros</LinkButton>} />
          ) : (
            <EmptyState icon={Users} art="patients" title="Nenhum paciente cadastrado" action={can(user.role, "patients.write") ? <LinkButton href="/pacientes/novo" variant="primario" icon={UserPlus}>Cadastrar o primeiro</LinkButton> : undefined}>
              Comece pelo cadastro: o sistema cria o número do prontuário automaticamente.
            </EmptyState>
          )
        ) : (
          <>
            <Table cards>
              <thead>
                <tr><Th>Paciente</Th><Th>Prontuário</Th><Th>Contato</Th><Th className="sm:max-xl:hidden">Idade</Th><Th>Situação</Th>{returns && <Th>Retorno</Th>}</tr>
              </thead>
              <tbody>
                {patients.map((p) => {
                  const age = ageFrom(p.birthDate);
                  return (
                    <tr key={p.id} className="group hover:bg-hover">
                      <Td>
                        <Link href={`/pacientes/${p.id}`} className="flex items-center gap-3">
                          <Avatar name={p.socialName ?? p.fullName} size={34} />
                          <span className="min-w-0">
                            <span className="block truncate text-tinta-1 group-hover:underline sm:max-xl:max-w-[220px]">{p.socialName ?? p.fullName}</span>
                            <span className="block truncate text-legenda text-tinta-3">{p.socialName ? p.fullName : p.cpf ? formatCpf(p.cpf) : p.insurance ?? "Particular"}</span>
                          </span>
                        </Link>
                      </Td>
                      <Td className="num text-tinta-2">nº {p.recordNumber}</Td>
                      <Td className="num text-tinta-2">{formatPhone(p.whatsapp ?? p.phone) || "—"}</Td>
                      <Td className="num text-tinta-2 sm:max-xl:hidden">{age !== null ? `${age} anos` : "—"}</Td>
                      <Td><Badge tone={PATIENT_STATUS_TONE[p.status]}>{PATIENT_STATUS_LABEL[p.status]}</Badge></Td>
                      {returns && <Td className="num text-aviso">{formatDateOnly(p.nextReviewAt)}</Td>}
                    </tr>
                  );
                })}
              </tbody>
            </Table>
            <Pagination page={page} pages={pages} total={total} href={(n) => link({ pagina: String(n) })} />
          </>
        )}
      </Panel>
    </>
  );
}
