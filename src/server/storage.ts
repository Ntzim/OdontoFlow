import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

// Armazenamento PRIVADO: fora de /public. Os arquivos só saem pela rota
// /api/arquivos/[id], que confere a sessão e a clínica antes de entregar.
// Para produção, troque por um bucket privado (S3/R2) mantendo esta mesma interface.

const ROOT = path.resolve(process.env.STORAGE_DIR || "./storage");

function resolveKey(key: string) {
  const full = path.resolve(ROOT, key);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("Caminho de arquivo inválido");
  return full;
}

export async function saveFile(clinicId: string, data: Buffer, ext: string) {
  const now = new Date();
  const safeExt = ext.replace(/[^a-z0-9]/gi, "").slice(0, 8).toLowerCase() || "bin";
  const key = [clinicId, now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), `${randomUUID()}.${safeExt}`].join("/");
  const full = resolveKey(key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data, { flag: "wx" }); // nunca sobrescreve
  const sha256 = createHash("sha256").update(data).digest("hex");
  return { storageKey: key, sha256, size: data.length };
}

export async function readStoredFile(key: string) {
  return readFile(resolveKey(key));
}
