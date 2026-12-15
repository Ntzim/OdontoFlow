import type { Metadata } from "next";
import Link from "next/link";
import { ScrollText } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { addDays, isDay, localToDate, todayLocal } from "@/lib/agenda";
import { AUDIT_AREAS, describeAction, diffChange } from "@/lib/audit-labels";
import { formatDateTime } from "@/lib/format";
import { EmptyState, Panel, PanelHeader, Table, Td, Th, buttonClass } from "@/components/ui";
import { FilterSheet } from "@/components/sheet";
import { Pagination } from "@/components/pagination";
import type { Prisma } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Auditoria" };
const PER_PAGE = 50;

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ usuario?: string; area?: string; de?: string; ate?: string; pagina?: string }> }) {
  const user = await requireUser("audit.read");
  const sp = await searchParams;
  const area = AUDIT_AREAS.find((a) => a.key === sp.area);
  const de = isDay(sp.de) ? sp.de : undefined;
  const ate = isDay(sp.ate) ? sp.ate : undefined;
  const users = await db.user.findMany({ where: { clinicId: user.clinicId }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  const who = users.find((u) => u.id === sp.usuario);
  const page = Math.max(1, Math.floor(Number(sp.pagina)) || 1);
  const where: Prisma.AuditLogWhereInput = {
    clinicId: user.clinicId,
    ...(who ? { userId: who.id } : {}),
    ...(area ? { OR: area.prefixes.map((p) => ({ action: { startsWith: p } })) } : {}),
    ...(de || ate ? { createdAt: { ...(de ? { gte: localToDate(de, "00:00") } : {}), ...(ate ? { lt: localToDate(addDays(ate, 1), "00:00") } : {}) } } : {}),
  };
  const [total, logs] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { user: { select: { name: true } } } }),
  ]);
  // Mostra de qual paciente é o registro
  const patientOf = (l: (typeof logs)[number]) => (l.entity === "Patient" ? l.entityId : ((l.after ?? l.before) as { patientId?: unknown } | null)?.patientId);
  const ids = [...new Set(logs.map(patientOf).filter((v): v is string => typeof v === "string"))];
  const names = new Map((ids.length ? await db.patient.findMany({ where: { clinicId: user.clinicId, id: { in: ids } }, select: { id: true, fullName: true } }) : []).map((p) => [p.id, p.fullName]));
  const href = (n: number) => `/configuracoes/auditoria?${new URLSearchParams(Object.entries({ usuario: who?.id, area: area?.key, de, ate, pagina: String(n) }).filter((e): e is [string, string] => !!e[1]))}`;

  return (
    <Panel className="min-w-0">
      <PanelHeader icon={ScrollText} title="Registro de auditoria" subtitle="Quem fez o quê, e quando. O sistema não oferece como alterar ou apagar estes registros." />
      <div className="mb-4 flex flex-wrap items-center gap-2 sm:mb-0 sm:block">
      <FilterSheet title="Filtrar registros" active={[who?.name, area?.label, de && `de ${de.split("-").reverse().join("/")}`, ate && `até ${ate.split("-").reverse().join("/")}`].filter(Boolean).join(" · ") || undefined} clear="/configuracoes/auditoria">
      <form className="grid grid-cols-2 items-end gap-3 text-apoio text-tinta-3 sm:mb-5 sm:flex sm:flex-wrap sm:gap-2">
        <label>Quem<select name="usuario" defaultValue={who?.id ?? ""} className="campo mt-1 !h-10"><option value="">Todos</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
        <label>Área<select name="area" defaultValue={area?.key ?? ""} className="campo mt-1 !h-10"><option value="">Todas</option>{AUDIT_AREAS.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}</select></label>
        <label>De<input type="date" name="de" max={todayLocal()} defaultValue={de} className="campo mt-1 !h-10" /></label>
        <label>Até<input type="date" name="ate" max={todayLocal()} defaultValue={ate} className="campo mt-1 !h-10" /></label>
        <button className={buttonClass("suave", "md", "max-sm:col-span-2")}>Filtrar</button>
      </form>
      </FilterSheet>
      </div>
      {logs.length === 0 ? <EmptyState icon={ScrollText} title="Nada neste filtro" /> : (
        <>
          <Table cards main={2}>
            <thead><tr><Th>Quando</Th><Th>Quem</Th><Th>O quê</Th><Th>IP</Th></tr></thead>
            <tbody>
              {logs.map((l) => {
                const changes = diffChange(l.before, l.after);
                const patientId = patientOf(l);
                const patient = typeof patientId === "string" ? names.get(patientId) : undefined;
                return (
                  <tr key={l.id}>
                    <Td className="num whitespace-nowrap text-tinta-2">{formatDateTime(l.createdAt)}</Td>
                    <Td>{l.user?.name ?? "Sistema"}</Td>
                    <Td>
                      {changes.length === 0 ? describeAction(l.action) : (
                        <details>
                          <summary className="min-h-6 cursor-pointer pointer-coarse:flex pointer-coarse:min-h-11 pointer-coarse:items-center">{describeAction(l.action)}</summary>
                          <ul className="mt-2 space-y-1 text-legenda text-tinta-3">{changes.map((c) => <li key={c.field} className="break-words whitespace-normal"><code>{c.field}</code>: {c.before !== undefined && <><s>{c.before}</s> → </>}{c.after}</li>)}</ul>
                        </details>
                      )}
                      {patient && <Link href={`/pacientes/${patientId}`} className="link-solto inline-flex min-h-6 items-center pointer-coarse:min-h-11 text-apoio text-tinta-3 hover:underline">{patient}</Link>}
                    </Td>
                    <Td className="text-tinta-3">{l.ip ?? "—"}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} total={total} href={href} />
        </>
      )}
    </Panel>
  );
}
