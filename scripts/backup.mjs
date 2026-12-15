// Backup completo: banco de dados + arquivos dos pacientes em um único arquivo.
// Uso: npm run backup
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { access, cp, mkdir, mkdtemp, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { cfg, encrypt, pg, run, tar } from "./backup-lib.mjs";

const NAME = /^odontoflow-\d{8}-\d{6}\.tar\.gz(\.enc)?$/;
const started = new Date();
const stamp = started.toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }).replace(/[-:]/g, "").replace(" ", "-");
const status = (s) => writeFile(path.join(cfg.dir, "ultimo.json"), JSON.stringify({ at: started.toISOString(), ...s }, null, 2));

await mkdir(cfg.dir, { recursive: true });
// Só um backup por vez; a trava de um processo morto expira em 2 horas
const lock = path.join(cfg.dir, ".em-andamento");
const age = await stat(lock).then((s) => Date.now() - s.mtimeMs, () => Infinity);
if (age < 2 * 3_600_000) {
  console.error("Já existe um backup em andamento.");
  process.exit(1);
}
await rm(lock, { force: true, recursive: true });
await mkdir(lock);
const tmp = await mkdtemp(path.join(cfg.dir, "tmp-"));
try {
  // 1. Banco primeiro: os arquivos nunca são alterados, então a cópia deles feita depois cobre tudo o que o banco cita
  const dump = path.join(tmp, "banco.dump");
  await pg("pg_dump", ["-d", cfg.db, "-Fc", "--no-owner"], { output: dump });
  // 2. Confere se o arquivo do banco pode ser lido
  const list = await pg("pg_restore", ["--list"], { input: dump });
  const tables = (list.match(/TABLE DATA/g) ?? []).length;
  if (!tables) throw new Error("O arquivo do banco saiu vazio.");
  // 3. Arquivos dos pacientes
  const hasStorage = await access(cfg.storage).then(() => true, () => false);
  if (hasStorage) await cp(cfg.storage, path.join(tmp, "storage"), { recursive: true });
  else await mkdir(path.join(tmp, "storage"));
  const files = (await readdir(path.join(tmp, "storage"), { recursive: true, withFileTypes: true })).filter((f) => f.isFile()).length;
  await writeFile(path.join(tmp, "manifesto.json"), JSON.stringify({ sistema: "OdontoFlow", em: started.toISOString(), banco: cfg.db, tabelas: tables, arquivos: files }, null, 2));
  // 4. Um arquivo só, cifrado se houver senha
  await run(tar, ["-czf", "pacote.tar.gz", "banco.dump", "manifesto.json", "storage"], { cwd: tmp });
  await run(tar, ["-tzf", "pacote.tar.gz"], { cwd: tmp });
  const name = `odontoflow-${stamp}.tar.gz${cfg.passphrase ? ".enc" : ""}`;
  let ready = path.join(tmp, "pacote.tar.gz");
  if (cfg.passphrase) {
    await encrypt(ready, path.join(tmp, "pacote.enc"), cfg.passphrase);
    ready = path.join(tmp, "pacote.enc");
  }
  await rename(ready, path.join(cfg.dir, name));
  const hash = createHash("sha256");
  await pipeline(createReadStream(path.join(cfg.dir, name)), hash);
  const { size } = await stat(path.join(cfg.dir, name));
  // 5. Retenção: guarda os mais recentes e só apaga arquivos com o nome do próprio backup
  const old = (await readdir(cfg.dir)).filter((f) => NAME.test(f)).sort().reverse().slice(cfg.keep);
  for (const f of old) await rm(path.join(cfg.dir, f));
  await status({ ok: true, file: name, size, sha256: hash.digest("hex"), tables, files, encrypted: !!cfg.passphrase, removed: old.length });
  console.log(`Backup pronto: ${path.join(cfg.dir, name)} (${(size / 1048576).toFixed(1)} MB, ${tables} tabelas, ${files} arquivos${cfg.passphrase ? ", cifrado" : ""}).`);
  if (!cfg.passphrase) console.log("Atenção: sem BACKUP_PASSPHRASE, este arquivo contém dados de saúde sem criptografia.");
  if (old.length) console.log(`${old.length} backup(s) antigo(s) removido(s); ficam os ${cfg.keep} mais recentes.`);
} catch (e) {
  await status({ ok: false, error: e.message });
  console.error("O backup falhou:", e.message);
  process.exitCode = 1;
} finally {
  await rm(tmp, { recursive: true, force: true });
  await rm(lock, { recursive: true, force: true });
}
