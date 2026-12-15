import type { Metadata } from "next";
import { cookies } from "next/headers";
import { createHash } from "node:crypto";
import { DatabaseBackup, Laptop, KeyRound } from "lucide-react";
import { requireUser, SESSION_COOKIE } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { revokeSessionAction } from "@/server/actions/settings";
import { formatDateTime } from "@/lib/format";
import { Alert, Badge, Panel, PanelHeader } from "@/components/ui";
import { fmtSize } from "@/lib/files";
import { autoBackup, backupOverdue, lastBackup } from "@/server/backup";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Senha e segurança" };

function device(ua: string | null) {
  if (!ua) return "Dispositivo desconhecido";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Mac OS/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "Outro";
  const br = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  return `${br} no ${os}`;
}

export default async function SecurityPage() {
  const user = await requireUser();
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  const currentId = createHash("sha256").update(token).digest("hex");
  const owner = can(user.role, "settings.write");
  const [sessions, backup] = await Promise.all([
    db.session.findMany({ where: { userId: user.id, expiresAt: { gt: new Date() } }, orderBy: { lastSeenAt: "desc" } }),
    owner ? lastBackup() : null,
  ]);
  const late = backupOverdue(backup);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel><PasswordForm /></Panel>
        <Panel>
          <PanelHeader icon={Laptop} title="Sessões ativas" subtitle="Saia de aparelhos que você não reconhece. A sessão expira após 2 horas sem uso." />
          <ul className="divide-y divide-linha">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-corpo text-tinta-1">{device(s.userAgent)} {s.id === currentId && <Badge tone="ok" className="ml-1">Esta sessão</Badge>}</p>
                  <p className="text-apoio text-tinta-3">Último uso {formatDateTime(s.lastSeenAt)}{s.ip ? ` · IP ${s.ip}` : ""}</p>
                </div>
                {s.id !== currentId && (
                  <form action={revokeSessionAction}>
                    <input type="hidden" name="id" value={s.id} />
                    <button className="rounded-full pointer-coarse:min-h-11 px-3 py-1 text-apoio text-erro hover:bg-erro-suave">Encerrar</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      {owner && (
        <Panel>
          <PanelHeader icon={DatabaseBackup} title="Backup" subtitle="Banco de dados e arquivos dos pacientes em um único arquivo." action={backup?.ok ? <Badge tone={late ? "aviso" : "ok"}>{late ? "Atrasado" : "Em dia"}</Badge> : <Badge tone="erro">{backup ? "Falhou" : "Nenhum"}</Badge>} />
          {late && <div className="mb-3"><Alert tone="aviso">{backup?.error ? `O último backup falhou: ${backup.error}` : "Não há backup concluído nos últimos 3 dias."} Para fazer um agora, rode <code>npm run backup</code> no computador onde o sistema está instalado.</Alert></div>}
          <dl className="grid gap-3 text-corpo sm:grid-cols-3">
            {[
              ["Último", backup ? `${formatDateTime(new Date(backup.at))}${backup.size ? ` · ${fmtSize(backup.size)}` : ""}` : "—"],
              ["Automático", autoBackup() ? "Todo dia, com o sistema ligado" : "Desligado (BACKUP_AUTO)"],
              ["Criptografia", backup?.ok ? (backup.encrypted ? "Sim" : "Não: defina BACKUP_PASSPHRASE") : "—"],
            ].map(([k, v]) => <div key={k} className="rounded-2xl bg-rebaixo px-4 py-3"><dt className="text-legenda text-tinta-3">{k}</dt><dd className="mt-0.5">{v}</dd></div>)}
          </dl>
          <p className="mt-3 text-apoio text-tinta-3">Guarde uma cópia fora deste computador. O passo a passo para restaurar está no README.</p>
        </Panel>
      )}
      <p className="flex items-center gap-2 px-1 text-apoio text-tinta-3"><KeyRound size={14} aria-hidden /> Senhas guardadas com argon2. Após 5 tentativas erradas, o acesso fica bloqueado por 15 minutos.</p>
    </div>
  );
}
