import { LogoMark } from "@/components/logo";
import { ShieldCheck, FileText, CalendarDays } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-acao p-12 text-acao-texto lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="rounded-[14px] bg-white/10 p-1"><LogoMark size={40} /></span>
          <span className="text-lg font-medium tracking-tight">OdontoFlow</span>
        </div>
        <div className="max-w-md">
          <h1 className="titulo-tela text-saudacao">Seu consultório inteiro, num lugar só.</h1>
          <p className="mt-4 text-titulo leading-relaxed text-white/75">
            Cadastre o paciente uma vez e use em todo lugar: prontuário, odontograma, agenda, financeiro e documentos prontos para imprimir.
          </p>
          <ul className="mt-10 space-y-4 text-corpo text-white/85">
            <li className="flex items-center gap-3"><FileText size={18} aria-hidden /> Prontuário e atestados com a sua identidade visual</li>
            <li className="flex items-center gap-3"><CalendarDays size={18} aria-hidden /> Agenda, retornos e faltas sob controle</li>
            <li className="flex items-center gap-3"><ShieldCheck size={18} aria-hidden /> Registros clínicos íntegros, com histórico de alterações</li>
          </ul>
        </div>
        <p className="text-legenda text-white/80">Dados de saúde protegidos conforme a LGPD.</p>
        <div aria-hidden className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-white/5" />
        <div aria-hidden className="pointer-events-none absolute -right-8 top-24 h-48 w-48 rounded-full bg-white/5" />
      </aside>
      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[420px] entra">{children}</div>
      </section>
    </main>
  );
}
