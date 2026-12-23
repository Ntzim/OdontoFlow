import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { findInvite, INVITE_PROBLEM } from "@/server/platform";
import { AccountForm } from "@/components/account-form";

export const metadata: Metadata = { title: "Abrir consultório" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ convite?: string }> }) {
  await connection();
  const { convite } = await searchParams;
  const found = await findInvite(convite);
  if ("problem" in found)
    return (
      <>
        <h2 className="titulo-tela text-tela">Abrir um consultório</h2>
        <p className="mt-2 text-corpo text-tinta-3">
          {convite ? INVITE_PROBLEM[found.problem!] : "O cadastro é feito por convite. Abra o endereço completo que você recebeu."}
        </p>
        <p className="mt-6 text-corpo"><Link href="/login" className="text-acao underline">Já tenho conta</Link></p>
      </>
    );
  return (
    <>
      <h2 className="titulo-tela text-tela">Abrir o seu consultório</h2>
      <p className="mt-2 text-corpo text-tinta-3">
        Pacientes, agenda e financeiro ficam só no seu consultório. Os dados abaixo vão no cabeçalho dos documentos e podem ser ajustados depois.
      </p>
      <AccountForm mode="signup" code={convite!} />
    </>
  );
}
