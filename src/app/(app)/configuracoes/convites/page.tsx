import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Send } from "lucide-react";
import { requireUser } from "@/server/auth";
import { isPlatformAdmin } from "@/server/platform";
import { revokeInviteAction } from "@/server/actions/platform";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { Badge, EmptyState, Panel, PanelHeader, Table, Td, Th } from "@/components/ui";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { InviteForm } from "./invite-form";

export const metadata: Metadata = { title: "Convites" };

export default async function InvitesPage() {
  const user = await requireUser();
  if (!isPlatformAdmin(user)) redirect("/sem-permissao");
  const invites = await db.clinicInvite.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  const clinics = await db.clinic.findMany({ where: { id: { in: invites.map((i) => i.clinicId).filter((x): x is string => !!x) } }, select: { id: true, name: true } });
  const now = new Date().getTime();
  const status = (i: (typeof invites)[number]) =>
    i.usedAt ? { tone: "ok" as const, label: "Usado" } : i.revokedAt ? { tone: "neutro" as const, label: "Cancelado" } : i.expiresAt.getTime() < now ? { tone: "neutro" as const, label: "Vencido" } : { tone: "marca" as const, label: "Aguardando" };
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <Panel>
        <PanelHeader icon={Send} title="Convites para novos consultórios" subtitle="Cada convite abre um consultório separado. Quem entra por ele não vê nada do seu." />
        {invites.length === 0 ? (
          <EmptyState icon={Send} title="Nenhum convite ainda">Gere um convite ao lado e envie para a dentista.</EmptyState>
        ) : (
          <Table narrow cards>
            <thead><tr><Th>Para quem</Th><Th>Situação</Th><Th>Criado</Th><Th /></tr></thead>
            <tbody>
              {invites.map((i) => {
                const s = status(i);
                const clinic = clinics.find((c) => c.id === i.clinicId);
                return (
                  <tr key={i.id}>
                    <Td data-principal>
                      <p className="text-tinta-1">{i.note ?? "—"}</p>
                      {clinic && <p className="text-apoio text-tinta-3">Abriu: {clinic.name}</p>}
                    </Td>
                    <Td>
                      <Badge tone={s.tone}>{s.label}</Badge>
                      {s.label === "Aguardando" && <p className="mt-1 text-legenda text-tinta-3">vale até {formatDateTime(i.expiresAt)}</p>}
                      {i.usedAt && <p className="mt-1 text-legenda text-tinta-3">em {formatDateTime(i.usedAt)}</p>}
                    </Td>
                    <Td className="text-apoio text-tinta-2">{formatDateTime(i.createdAt)}</Td>
                    <Td className="text-right">
                      {s.label === "Aguardando" && (
                        <form action={revokeInviteAction}>
                          <input type="hidden" name="id" value={i.id} />
                          <ConfirmSubmit title="Cancelar este convite?" description="O endereço deixa de funcionar. Se a pessoa ainda precisar, gere outro." confirm="Cancelar convite" className="min-h-9 pointer-coarse:min-h-11 rounded-full px-2.5 py-1 text-apoio text-erro hover:bg-erro-suave">Cancelar</ConfirmSubmit>
                        </form>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Panel>
      <Panel className="self-start"><InviteForm /></Panel>
    </div>
  );
}
