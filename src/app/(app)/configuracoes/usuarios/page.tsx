import type { Metadata } from "next";
import { Users } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { updateUserAction } from "@/server/actions/settings";
import { ROLE_LABEL } from "@/lib/permissions";
import { formatDateTime } from "@/lib/format";
import { Avatar, Badge, Panel, PanelHeader, Table, Td, Th, cx } from "@/components/ui";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { NewUserForm } from "./new-user-form";
import { CroForm } from "./cro-form";

export const metadata: Metadata = { title: "Usuários" };

const ROLES = ["OWNER", "DENTIST", "ASSISTANT", "RECEPTION"] as const;

export default async function UsersPage() {
  const me = await requireUser("users.manage");
  const users = await db.user.findMany({ where: { clinicId: me.clinicId }, include: { professional: { select: { cro: true, croUf: true } } }, orderBy: [{ active: "desc" }, { name: "asc" }] });
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <Panel>
        <PanelHeader icon={Users} title="Usuários" subtitle="Cada pessoa tem o próprio acesso. Tudo o que fazem fica registrado na auditoria." />
        <Table narrow cards>
          <thead><tr><Th>Pessoa</Th><Th>Função</Th><Th>Último acesso</Th><Th /></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className={cx(!u.active && "bg-rebaixo")}>
                <Td>
                  <div className="flex items-center gap-3">
                    <Avatar name={u.name} size={32} />
                    <div className="min-w-0">
                      <p className="truncate text-tinta-1">{u.name} {u.id === me.id && <span className="text-legenda text-tinta-3">(você)</span>}</p>
                      <p className="truncate text-apoio text-tinta-3">{u.email}</p>
                      {u.professional ? (
                        <p className="text-legenda text-tinta-3">CRO-{u.professional.croUf} {u.professional.cro}</p>
                      ) : (u.role === "DENTIST" || u.role === "OWNER") && u.active ? (
                        <>
                          <p className="mt-1"><Badge tone="aviso">Sem CRO: não emite documentos</Badge></p>
                          <CroForm id={u.id} name={u.name} />
                        </>
                      ) : null}
                    </div>
                  </div>
                </Td>
                <Td>
                  {u.id === me.id ? (
                    <Badge tone="marca">{ROLE_LABEL[u.role]}</Badge>
                  ) : (
                    <form action={updateUserAction} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <select name="role" defaultValue={u.role} className="campo !w-auto !py-1.5 text-apoio" aria-label={`Função de ${u.name}`}>
                        {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                      </select>
                      <button className="rounded-full px-2.5 py-1 text-apoio text-acao hover:bg-acao-suave">Salvar</button>
                    </form>
                  )}
                </Td>
                <Td className="text-apoio text-tinta-2">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "nunca"}</Td>
                <Td className="text-right">
                  {u.id !== me.id && (
                    <form action={updateUserAction}>
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="toggle" value="1" />
                      {u.active ? (
                        <ConfirmSubmit title={`Bloquear o acesso de ${u.name}?`} description="A pessoa deixa de entrar no sistema. Os registros dela continuam guardados e o acesso pode ser reativado depois." confirm="Bloquear acesso" className="min-h-9 pointer-coarse:min-h-11 rounded-full px-2.5 py-1 text-apoio text-erro hover:bg-erro-suave">Bloquear acesso</ConfirmSubmit>
                      ) : (
                        <button className="min-h-9 pointer-coarse:min-h-11 rounded-full px-2.5 py-1 text-apoio text-ok hover:bg-ok-suave">Reativar</button>
                      )}
                    </form>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <div className="mt-5 grid gap-2 text-apoio text-tinta-3 sm:grid-cols-2">
          <p><b className="font-medium text-tinta-2">Responsável:</b> tudo, inclusive usuários e configurações.</p>
          <p><b className="font-medium text-tinta-2">Cirurgiã(o)-dentista:</b> atendimento clínico e documentos.</p>
          <p><b className="font-medium text-tinta-2">Auxiliar:</b> agenda, pacientes, estoque; lê o prontuário.</p>
          <p><b className="font-medium text-tinta-2">Recepção:</b> agenda, cadastro e financeiro; sem prontuário.</p>
        </div>
      </Panel>
      <Panel className="self-start"><NewUserForm /></Panel>
    </div>
  );
}
