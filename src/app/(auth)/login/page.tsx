import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/server/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getCurrentUser()) redirect("/");
  if ((await db.user.count()) === 0) redirect("/primeiro-acesso");
  const { next } = await searchParams;
  return (
    <>
      <h2 className="titulo-tela text-tela">Bem-vinda de volta</h2>
      <p className="mt-2 text-corpo text-tinta-3">Entre com seu e-mail e senha.</p>
      <LoginForm next={next ?? ""} />
    </>
  );
}
