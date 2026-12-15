import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Primeiro acesso" };

export default async function SetupPage() {
  // Sem isto, o build congelaria a resposta de "já existe conta?"
  await connection();
  if ((await db.user.count()) > 0) redirect("/login");
  return (
    <>
      <h2 className="titulo-tela text-tela">Vamos começar</h2>
      <p className="mt-2 text-corpo text-tinta-3">
        Crie a sua conta. Esses dados vão no cabeçalho dos documentos e podem ser ajustados depois em Configurações.
      </p>
      <SetupForm />
    </>
  );
}
