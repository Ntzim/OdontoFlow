import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { sameOrigin } from "@/lib/request";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/server/auth";
import { can } from "@/lib/permissions";
import { audit } from "@/server/audit";
import { saveFile } from "@/server/storage";
import { parseDateOnly } from "@/lib/format";
import { todayLocal } from "@/lib/agenda";
import { CLINICAL_KINDS, MAX_FILE_MB, isClinicalKind, sniffFile } from "@/lib/files";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Recebe um anexo clínico por vez (multipart: patientId, kind, takenAt, notes, file). */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return fail("Origem inválida", 403);
  const user = await getCurrentUser();
  if (!user) return fail("Sua sessão expirou. Entre novamente.", 401);
  if (!can(user.role, "files.write")) return fail("Sem permissão para anexar arquivos.", 403);

  const limit = MAX_FILE_MB * 1024 * 1024;
  const tooBig = `O arquivo passa de ${MAX_FILE_MB} MB.`;
  if (Number(request.headers.get("content-length") ?? 0) > limit + 64 * 1024) return fail(tooBig, 413);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("O envio foi interrompido. Tente de novo.", 400);
  }
  const file = form.get("file");
  const kind = form.get("kind");
  const takenAt = String(form.get("takenAt") ?? "");
  const notes = String(form.get("notes") ?? "").trim().slice(0, 2000) || null;
  if (!(file instanceof File) || file.size === 0) return fail("Arquivo vazio ou ausente.", 400);
  if (file.size > limit) return fail(tooBig, 413);
  if (!isClinicalKind(kind)) return fail("Escolha o tipo de exame.", 400);
  if (takenAt && (!parseDateOnly(takenAt) || takenAt > todayLocal())) return fail("Data do exame inválida.", 400);
  const patient = await db.patient.findFirst({ where: { id: String(form.get("patientId") ?? ""), clinicId: user.clinicId }, select: { id: true } });
  if (!patient) return fail("Paciente não encontrado.", 404);

  const data = Buffer.from(await file.arrayBuffer());
  const type = sniffFile(data);
  if (!type) return fail("Formato não aceito. Use JPG, PNG, WebP, GIF, PDF, DICOM, STL ou ZIP.", 415);
  const sha256 = createHash("sha256").update(data).digest("hex");
  const dup = await db.storedFile.findFirst({ where: { clinicId: user.clinicId, patientId: patient.id, sha256, kind: { in: CLINICAL_KINDS } }, select: { originalName: true, archivedAt: true } });
  if (dup) return fail(`Este arquivo já está no prontuário (“${dup.originalName}”${dup.archivedAt ? ", arquivado" : ""}).`, 409);

  const saved = await saveFile(user.clinicId, data, type.ext);
  const name = file.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(-180) || `arquivo.${type.ext}`;
  const row = await db.$transaction(async (tx) => {
    const f = await tx.storedFile.create({
      data: { clinicId: user.clinicId, patientId: patient.id, kind, originalName: name, mimeType: type.mime, size: saved.size, storageKey: saved.storageKey, sha256: saved.sha256, takenAt: parseDateOnly(takenAt), notes, uploadedById: user.id },
    });
    await audit(user, "file.upload", "StoredFile", f.id, { after: { patientId: patient.id, kind, name, sha256: saved.sha256 } }, tx);
    return f;
  });
  revalidatePath("/exames", "layout");
  revalidatePath(`/pacientes/${patient.id}`, "layout");
  return NextResponse.json({ id: row.id });
}
