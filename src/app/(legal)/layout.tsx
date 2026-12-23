import Link from "next/link";
import { connection } from "next/server";
import { LogoMark } from "@/components/logo";
import { TERMS_VERSION } from "@/lib/terms";

export default async function LegalLayout({ children }: { children: React.ReactNode }) {
  // Lido a cada visita: no Railway as variáveis só existem com o servidor no ar, não na hora do build
  await connection();
  // Quem presta o serviço. Preencha antes de oferecer o sistema a outros consultórios.
  const LEGAL_NAME = process.env.PLATFORM_LEGAL_NAME;
  const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL;
  const [y, m, d] = TERMS_VERSION.split("-");
  return (
    <main className="mx-auto max-w-[720px] px-5 py-10 sm:py-14">
      <Link href="/login" className="inline-flex items-center gap-2.5 text-tinta-1">
        <LogoMark size={32} />
        <span className="text-titulo font-medium tracking-tight">OdontoFlow</span>
      </Link>
      <article className="texto-legal mt-8">{children}</article>
      <footer className="mt-12 border-t border-linha pt-5 text-apoio text-tinta-3">
        <p>Versão de {d}/{m}/{y}.</p>
        {LEGAL_NAME && <p>Serviço prestado por {LEGAL_NAME}.</p>}
        {SUPPORT_EMAIL && <p>Dúvidas e pedidos sobre dados: <a className="text-acao underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>}
        <p className="mt-2"><Link className="text-acao underline" href="/termos">Termos de uso</Link> · <Link className="text-acao underline" href="/privacidade">Política de privacidade</Link></p>
      </footer>
    </main>
  );
}
