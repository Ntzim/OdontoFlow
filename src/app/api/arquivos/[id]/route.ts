import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/server/auth";
import { can } from "@/lib/permissions";
import { readStoredFile } from "@/server/storage";
import { audit } from "@/server/audit";
import { isViewable } from "@/lib/files";

// Entrega um arquivo privado somente para usuários da mesma clínica com permissão.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const { id } = await params;
  const file = await db.storedFile.findFirst({ where: { id, clinicId: user.clinicId } });
  if (!file) return NextResponse.json({ error: "Arquivo não encontrado" }, { status: 404 });
  const clinical = file.patientId && file.kind !== "GENERATED_PDF";
  if (clinical && !can(user.role, "clinical.read")) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  if (file.kind === "GENERATED_PDF" && !can(user.role, "documents.read")) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });

  const data = await readStoredFile(file.storageKey);
  // Formatos que o navegador não exibe com segurança saem sempre como download
  const download = request.nextUrl.searchParams.get("baixar") === "1" || !isViewable(file.mimeType);
  // Download de documento com dados de saúde fica registrado (a visualização na tela já é auditada pelo acesso ao prontuário).
  if (download && file.patientId) await audit(user, "document.download", "StoredFile", file.id);
  const name = encodeURIComponent(file.originalName);
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(data.length),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${name}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
