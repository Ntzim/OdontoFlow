// Restaura um backup em um banco NOVO e em uma pasta NOVA. Nunca mexe nos dados em uso.
// Uso: npm run restaurar -- backups/odontoflow-AAAAMMDD-HHMMSS.tar.gz [nome_do_banco]
import { access, mkdir, mkdtemp, readFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import { cfg, decrypt, pg, run, tar } from "./backup-lib.mjs";

const [file, target = `${cfg.db}_restaurado`] = process.argv.slice(2);
const stop = (m) => {
  console.error(m);
  process.exit(1);
};
if (!file) stop("Uso: npm run restaurar -- <arquivo do backup> [nome_do_banco]");
if (!/^[a-z][a-z0-9_]{0,60}$/.test(target)) stop("Nome do banco: use letras minúsculas, números e _.");
if (target === cfg.db) stop("Escolha outro nome: este é o banco em uso e não será sobrescrito.");
const source = path.resolve(file);
await access(source).catch(() => stop(`Arquivo não encontrado: ${source}`));
const storage = path.join(path.dirname(cfg.storage), `storage_${target}`);
if (await access(storage).then(() => true, () => false)) stop(`A pasta ${storage} já existe. Escolha outro nome de banco.`);
const exists = await pg("psql", ["-d", "postgres", "-tAc", `SELECT 1 FROM pg_database WHERE datname = '${target}'`]);
if (exists.trim()) stop(`O banco ${target} já existe. Escolha outro nome.`);

await mkdir(cfg.dir, { recursive: true });
const tmp = await mkdtemp(path.join(cfg.dir, "tmp-"));
let created = false;
try {
  let pack = source;
  if (source.endsWith(".enc")) {
    if (!cfg.passphrase) throw new Error("Este backup é cifrado. Informe BACKUP_PASSPHRASE no .env.");
    pack = path.join(tmp, "pacote.tar.gz");
    await decrypt(source, pack, cfg.passphrase);
  }
  await run(tar, ["-xzf", path.relative(tmp, pack)], { cwd: tmp });
  const info = JSON.parse(await readFile(path.join(tmp, "manifesto.json"), "utf8"));
  await pg("createdb", [target]);
  created = true;
  await pg("pg_restore", ["-d", target, "--no-owner", "--exit-on-error", "--single-transaction"], { input: path.join(tmp, "banco.dump") });
  await rename(path.join(tmp, "storage"), storage);
  const patients = await pg("psql", ["-d", target, "-tAc", 'SELECT count(*) FROM "Patient"']);
  console.log(`Backup de ${new Date(info.em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} restaurado.
  Banco:    ${target} (${patients.trim()} pacientes)
  Arquivos: ${storage} (${info.arquivos})
Os dados em uso não foram alterados. Para passar a usar esta cópia, ajuste no .env o nome do banco em DATABASE_URL e o STORAGE_DIR, e reinicie o sistema.`);
} catch (e) {
  if (created) await pg("dropdb", [target]).catch(() => {});
  console.error("A restauração falhou:", e.message);
  process.exitCode = 1;
} finally {
  await rm(tmp, { recursive: true, force: true });
}
