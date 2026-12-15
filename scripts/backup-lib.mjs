// Peças comuns do backup e da restauração.
import "dotenv/config";
import { spawn } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { open, stat } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";

const url = new URL(process.env.DATABASE_URL ?? "postgresql://invalido");
export const cfg = {
  db: decodeURIComponent(url.pathname.slice(1)),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  host: url.hostname,
  port: url.port || "5432",
  // Vazio = usar pg_dump/pg_restore instalados nesta máquina
  container: process.env.BACKUP_DOCKER_CONTAINER ?? "odontoflow-db",
  storage: path.resolve(process.env.STORAGE_DIR || "./storage"),
  dir: path.resolve(process.env.BACKUP_DIR || "./backups"),
  keep: Math.max(1, Number(process.env.BACKUP_KEEP) || 30),
  passphrase: process.env.BACKUP_PASSPHRASE || "",
};

/** Roda um programa. stdin/stdout podem ser arquivos; devolve a saída em texto quando não há arquivo. */
export async function run(cmd, args, { cwd, input, output, env } = {}) {
  const child = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
  let err = "", out = "";
  child.stderr.on("data", (d) => (err += d));
  const exit = new Promise((ok, fail) => {
    child.on("error", (e) => fail(new Error(`Não foi possível executar ${cmd}: ${e.message}`)));
    child.on("close", (code) => (code === 0 ? ok() : fail(new Error(`${cmd} falhou (código ${code}): ${err.trim().slice(0, 500)}`))));
  });
  // Se o programa encerrar antes de ler tudo, quem informa o erro é o código de saída
  const feed = input ? pipeline(createReadStream(input), child.stdin).catch(() => {}) : child.stdin.end();
  const drain = output ? pipeline(child.stdout, createWriteStream(output)) : new Promise((ok) => child.stdout.on("data", (d) => (out += d)).on("end", ok));
  await Promise.all([exit, feed, drain]);
  return out;
}

/** Programa do PostgreSQL, dentro do contêiner ou nesta máquina. */
export function pg(tool, args, io = {}) {
  if (cfg.container) return run("docker", ["exec", "-i", cfg.container, tool, "-U", cfg.user, ...args], io);
  return run(tool, ["-h", cfg.host, "-p", cfg.port, "-U", cfg.user, ...args], { ...io, env: { PGPASSWORD: cfg.password } });
}

// No Windows, o tar do sistema; o do Git Bash confunde "C:" com um servidor
export const tar = process.platform === "win32" ? path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";

// Arquivo cifrado: "ODFB1" + sal (16) + iv (12) + conteúdo + etiqueta de autenticação (16)
const MAGIC = Buffer.from("ODFB1");
const key = (pass, salt) => scryptSync(pass, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });

export async function encrypt(from, to, pass) {
  const salt = randomBytes(16), iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(pass, salt), iv);
  const out = createWriteStream(to);
  out.write(Buffer.concat([MAGIC, salt, iv]));
  await pipeline(createReadStream(from), c, out, { end: false });
  await new Promise((ok, fail) => out.on("error", fail).end(c.getAuthTag(), ok));
}

export async function decrypt(from, to, pass) {
  const { size } = await stat(from);
  const f = await open(from);
  const head = Buffer.alloc(33), tag = Buffer.alloc(16);
  await f.read(head, 0, 33, 0);
  await f.read(tag, 0, 16, size - 16);
  await f.close();
  if (size < 49 || !head.subarray(0, 5).equals(MAGIC)) throw new Error("Este arquivo não é um backup cifrado do OdontoFlow.");
  const d = createDecipheriv("aes-256-gcm", key(pass, head.subarray(5, 21)), head.subarray(21, 33));
  d.setAuthTag(tag);
  try {
    await pipeline(createReadStream(from, { start: 33, end: size - 17 }), d, createWriteStream(to));
  } catch {
    throw new Error("Senha do backup incorreta ou arquivo danificado.");
  }
}
