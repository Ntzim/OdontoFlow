import "server-only";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/server/auth";

export type OnboardingStep = { key: string; title: string; detail: string; href: string; cta: string; done: boolean };

/** Primeiros passos de um consultório novo. Some quando tudo estiver feito ou quando a responsável fechar. */
export async function onboardingFor(user: CurrentUser): Promise<OnboardingStep[] | null> {
  if (user.role !== "OWNER") return null;
  const clinic = await db.clinic.findUnique({ where: { id: user.clinicId }, select: { settings: true } });
  if ((clinic?.settings as { onboardingHidden?: boolean } | null)?.onboardingHidden) return null;
  const [prof, locations, priced, patients, documents] = await Promise.all([
    user.professionalId ? db.professional.findFirst({ where: { id: user.professionalId, clinicId: user.clinicId }, select: { logoFileId: true } }) : null,
    db.location.count({ where: { clinicId: user.clinicId, active: true } }),
    db.procedure.count({ where: { clinicId: user.clinicId, active: true, defaultPrice: { gt: 0 } } }),
    db.patient.count({ where: { clinicId: user.clinicId } }),
    db.document.count({ where: { clinicId: user.clinicId } }),
  ]);
  const steps: OnboardingStep[] = [
    { key: "cro", title: "Seus dados e o CRO", detail: "Vão no cabeçalho de todo documento", href: "/configuracoes", cta: "Conferir", done: !!prof },
    { key: "logo", title: "Seu logo", detail: "Aparece no prontuário e no atestado", href: "/configuracoes", cta: "Enviar logo", done: !!prof?.logoFileId },
    { key: "local", title: "Endereço de atendimento", detail: "Sai no rodapé dos documentos", href: "/configuracoes/locais", cta: "Cadastrar", done: locations > 0 },
    { key: "precos", title: "Preços dos procedimentos", detail: "Para montar orçamentos em segundos", href: "/configuracoes/procedimentos", cta: "Definir preços", done: priced > 0 },
    { key: "pacientes", title: "Seus pacientes", detail: "Traga de uma planilha ou cadastre o primeiro", href: "/pacientes/importar", cta: "Importar planilha", done: patients > 0 },
    { key: "documento", title: "Primeiro documento", detail: "Atestado, receita ou prontuário em PDF", href: "/documentos/novo", cta: "Gerar documento", done: documents > 0 },
  ];
  return steps.every((s) => s.done) ? null : steps;
}
