import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Sparkles } from "lucide-react";
import { requireUser } from "@/server/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { hoursFor } from "@/lib/hours";
import { Alert, Panel } from "@/components/ui";
import { ProfessionalForm } from "./professional-form";
import { ClinicNameForm } from "./clinic-name-form";

export const metadata: Metadata = { title: "Configurações" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ "boas-vindas"?: string }> }) {
  const user = await requireUser();
  if (!can(user.role, "settings.write")) redirect("/configuracoes/seguranca");
  const welcome = (await searchParams)["boas-vindas"] === "1";
  const [clinic, professional, locations] = await Promise.all([
    db.clinic.findUniqueOrThrow({ where: { id: user.clinicId }, select: { name: true } }),
    db.professional.findFirst({ where: { clinicId: user.clinicId, ...(user.professionalId ? { id: user.professionalId } : {}) } }),
    db.location.count({ where: { clinicId: user.clinicId } }),
  ]);

  return (
    <div className="space-y-4">
      {welcome && (
        <Alert tone="ok">
          <span className="inline-flex items-start gap-2">
            <Sparkles size={16} className="mt-0.5 shrink-0" aria-hidden />
            <span>Conta criada! Complete seus dados, envie o seu logo e cadastre {locations ? "os" : "pelo menos um"} local de atendimento: tudo isso vai nos documentos.</span>
          </span>
        </Alert>
      )}
      <Panel>
        <ClinicNameForm name={clinic.name} />
      </Panel>
      <Panel>
        <ProfessionalForm
          p={{
            fullName: professional?.fullName ?? "",
            displayName: professional?.displayName ?? "",
            title: professional?.title ?? "Cirurgiã-Dentista",
            cro: professional?.cro ?? "",
            croUf: professional?.croUf ?? "SP",
            specialties: professional?.specialties.join(", ") ?? "",
            phone: professional?.phone ?? "",
            whatsapp: professional?.whatsapp ?? "",
            email: professional?.email ?? "",
            serviceInfo: professional?.serviceInfo ?? "",
            brandColor: professional?.brandColor ?? "#3B87AE",
            logoFileId: professional?.logoFileId ?? null,
            signatureFileId: professional?.signatureFileId ?? null,
          }}
          hours={hoursFor(professional?.workingHours)}
        />
      </Panel>
    </div>
  );
}
