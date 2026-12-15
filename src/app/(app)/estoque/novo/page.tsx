import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { LinkButton, PageHeader, Panel } from "@/components/ui";
import { ProductForm } from "@/components/inventory/forms";

export const metadata: Metadata = { title: "Novo produto" };

export default async function NewProductPage() {
  const user = await requireUser("inventory.write");
  const cats = await db.product.findMany({ where: { clinicId: user.clinicId, category: { not: null } }, distinct: ["category"], select: { category: true } });
  return (
    <>
      <PageHeader title="Novo produto" hint="Depois de cadastrar, registre a primeira entrada com lote e validade." actions={<LinkButton href="/estoque" variant="fantasma" icon={ArrowLeft}>Estoque</LinkButton>} />
      <Panel className="max-w-2xl"><ProductForm categories={cats.map((c) => c.category!)} /></Panel>
    </>
  );
}
