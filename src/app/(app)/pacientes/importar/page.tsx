import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/server/auth";
import { PageHeader, Panel } from "@/components/ui";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Importar pacientes" };

export default async function ImportPage() {
  await requireUser("patients.write");
  return (
    <>
      <Link href="/pacientes" className="alvo mb-3 hidden items-center gap-1.5 text-apoio text-tinta-3 hover:text-tinta-1 sm:inline-flex"><ArrowLeft size={14} aria-hidden /> Pacientes</Link>
      <PageHeader title="Importar pacientes" hint="Traga a lista de pacientes de uma planilha ou de outro sistema. Nada é gravado antes de você conferir." />
      <Panel><ImportForm /></Panel>
    </>
  );
}
