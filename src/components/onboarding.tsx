import Link from "next/link";
import { Check, Rocket, X } from "lucide-react";
import { hideOnboardingAction } from "@/server/actions/settings";
import type { OnboardingStep } from "@/server/onboarding";
import { Panel, PanelHeader, cx } from "@/components/ui";

export function Onboarding({ steps, welcome }: { steps: OnboardingStep[]; welcome: boolean }) {
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);
  return (
    <Panel>
      <PanelHeader
        icon={Rocket}
        title={welcome ? "Boas-vindas! Vamos deixar tudo pronto" : "Primeiros passos"}
        subtitle={`${done} de ${steps.length} feitos · leva poucos minutos`}
        action={
          <form action={hideOnboardingAction}>
            <button className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-apoio text-tinta-3 hover:bg-rebaixo hover:text-tinta-1 pointer-coarse:min-h-11" aria-label="Fechar primeiros passos">
              <X size={14} aria-hidden /> <span className="hidden sm:inline">Fechar</span>
            </button>
          </form>
        }
      />
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-rebaixo" role="progressbar" aria-label="Primeiros passos feitos" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done}>
        <div className="h-full rounded-full bg-acao" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.key} className={cx("flex items-start gap-3 rounded-2xl p-3", s === next ? "bg-acao-suave" : "bg-rebaixo")}>
            <span aria-hidden className={cx("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-legenda font-semibold", s.done ? "bg-ok text-white" : "bg-superficie text-tinta-2")}>
              {s.done ? <Check size={14} /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cx("text-corpo font-medium", s.done ? "text-tinta-3 line-through" : "text-tinta-1")}>{s.title}<span className="sr-only">{s.done ? " (feito)" : ""}</span></p>
              <p className="text-apoio text-tinta-3">{s.detail}</p>
              {!s.done && <Link href={s.href} className="alvo mt-1 inline-block text-apoio font-medium text-acao underline-offset-2 hover:underline">{s.cta}</Link>}
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
