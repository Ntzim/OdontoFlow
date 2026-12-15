import "server-only";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";

// O trabalho fica em scripts/backup.mjs, que também roda pelo terminal (npm run backup).
// Aqui: ler o resultado do último e disparar um por dia enquanto o sistema estiver no ar.

export type BackupStatus = { at: string; ok: boolean; file?: string; size?: number; files?: number; encrypted?: boolean; error?: string };

const DAY = 24 * 3_600_000;
const root = () => /*turbopackIgnore: true*/ process.cwd();
const dir = () => path.resolve(root(), process.env.BACKUP_DIR || "./backups");
export const autoBackup = () => process.env.BACKUP_AUTO === "1";

export async function lastBackup(): Promise<BackupStatus | null> {
  try {
    return JSON.parse(await readFile(path.join(dir(), "ultimo.json"), "utf8")) as BackupStatus;
  } catch {
    return null;
  }
}

const isStale = (b: BackupStatus | null, limit: number) => !b?.ok || Date.now() - Date.parse(b.at) > limit;
/** Passou de 3 dias sem backup bom: hora de avisar. */
export const backupOverdue = (b: BackupStatus | null) => isStale(b, 3 * DAY);

export function runBackup() {
  return new Promise<boolean>((resolve) => {
    const child = spawn(process.execPath, [path.join(root(), "scripts", "backup.mjs")], { cwd: root(), stdio: "ignore", windowsHide: true });
    child.on("error", () => resolve(false));
    child.on("close", (code) => resolve(code === 0));
  });
}

const g = globalThis as unknown as { backupTimer?: NodeJS.Timeout };

/** Confere a cada hora; faz o backup quando o último bom tem mais de 24 horas. */
export function scheduleBackups() {
  if (!autoBackup() || g.backupTimer) return;
  const tick = async () => {
    if (!isStale(await lastBackup(), DAY)) return;
    const ok = await runBackup();
    console.log(ok ? "[backup] backup diário concluído" : "[backup] o backup diário falhou; veja Configurações › Senha e segurança");
  };
  g.backupTimer = setInterval(() => void tick(), 3_600_000);
  g.backupTimer.unref();
  setTimeout(() => void tick(), 60_000).unref();
}
