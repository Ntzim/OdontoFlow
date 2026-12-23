import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { setupAllowed } from "@/server/auth";
import { AccountForm } from "@/components/account-form";

export const metadata: Metadata = { title: "Primeiro acesso" };

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ codigo?: string }> }) {
  // Sem isto, o build congelaria a resposta de "já existe conta?"
  await connection();
  if ((await db.user.count()) > 0) redirect("/login");
  const { codigo } = await searchParams;
  if (!setupAllowed(codigo))
    return (
      <>
        <h2 className="titulo-tela text-tela">Primeiro acesso</h2>
        <p className="mt-2 text-corpo text-tinta-3">Para criar a conta da responsável, abra o endereço completo, com o código recebido na instalação.</p>
      </>
    );
  return (
    <>
      <h2 className="titulo-tela text-tela">Vamos começar</h2>
      <p className="mt-2 text-corpo text-tinta-3">
        Crie a sua conta. Esses dados vão no cabeçalho dos documentos e podem ser ajustados depois em Configurações.
      </p>
      <AccountForm mode="setup" code={codigo ?? ""} />
    </>
  );
}
