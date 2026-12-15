import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { DOC_META, needsSignature } from "@/lib/documents";
import { formatDateTime } from "@/lib/format";
import { SignScreen } from "@/components/documents/sign-screen";

export const metadata: Metadata = { title: "Assinar documento" };

export default async function SignPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("documents.issue");
  const { id } = await params;
  const doc = await db.document.findFirst({
    where: { id, clinicId: user.clinicId },
    include: { patient: { select: { fullName: true, guardians: { select: { name: true }, where: { isTreatmentResponsible: true }, orderBy: { createdAt: "asc" }, take: 1 } } }, professional: { select: { displayName: true } } },
  });
  if (!doc) notFound();
  // Depois de assinar, a página se refaz com a situação nova: quem decide sair é a tela de agradecimento
  if (doc.status === "VOIDED" || (doc.status === "SIGNED" && !doc.signature) || !needsSignature(doc.type) || !doc.fileId) redirect(`/documentos/${id}`);
  const body = DOC_META[doc.type as keyof typeof DOC_META]?.layout === "letterhead" ? (doc.data as { body?: string } | null)?.body : undefined;
  const guardian = doc.patient.guardians[0]?.name ?? null;
  return (
    <SignScreen
      id={doc.id}
      title={doc.title}
      body={body || null}
      fileUrl={`/api/arquivos/${doc.fileId}`}
      patient={doc.patient.fullName}
      guardian={guardian}
      professional={doc.professional?.displayName ?? null}
      issuedAt={formatDateTime(doc.issuedAt)}
      signed={doc.status === "SIGNED"}
    />
  );
}
