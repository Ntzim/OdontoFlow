import { z } from "zod";
import { optionalCep, optionalCpf, optionalDate, optionalEmail, optionalPhone, optionalText } from "@/lib/validation";
import { ageFrom, parseDateOnly } from "@/lib/format";

export const PATIENT_STATUS_LABEL = {
  LEAD: "Contato (não iniciou)",
  ACTIVE: "Ativo",
  IN_TREATMENT: "Em tratamento",
  DISCHARGED: "Alta",
  INACTIVE: "Inativo",
} as const;

export const PATIENT_STATUS_TONE = {
  LEAD: "info",
  ACTIVE: "neutro",
  IN_TREATMENT: "agua",
  DISCHARGED: "ok",
  INACTIVE: "neutro",
} as const;

export const MARITAL = ["Solteiro(a)", "Casado(a)", "União estável", "Divorciado(a)", "Separado(a)", "Viúvo(a)"];
export const SEX = ["Feminino", "Masculino", "Intersexo", "Prefere não informar"];
export const SOURCES = ["Indicação de paciente", "Instagram", "Google", "Facebook", "WhatsApp", "Convênio", "Passou em frente", "Outro"];
export const KINSHIP = ["Mãe", "Pai", "Avó / Avô", "Tia / Tio", "Irmã / Irmão", "Cônjuge", "Filha / Filho", "Tutor(a) legal", "Curador(a)", "Outro"];

export const guardianSchema = z.object({
  id: z.string().optional(),
  name: z.string({ error: "Informe o nome do responsável." }).trim().min(3, "Informe o nome do responsável."),
  cpf: optionalCpf,
  rg: optionalText(30),
  rgIssuer: optionalText(20),
  maritalStatus: optionalText(40),
  phone: optionalPhone,
  email: optionalEmail,
  address: optionalText(300),
  kinship: optionalText(40),
  relation: optionalText(80),
  isTreatmentResponsible: z.boolean().default(true),
});

export type GuardianInput = z.input<typeof guardianSchema>;

export const patientSchema = z
  .object({
    status: z.enum(["LEAD", "ACTIVE", "IN_TREATMENT", "DISCHARGED", "INACTIVE"]).default("ACTIVE"),
    fullName: z.string({ error: "Informe o nome completo." }).min(3, "Informe o nome completo.").max(160),
    socialName: optionalText(120),
    cpf: optionalCpf,
    rg: optionalText(30),
    rgIssuer: optionalText(20),
    birthDate: optionalDate,
    sex: optionalText(40),
    phone: optionalPhone,
    whatsapp: optionalPhone,
    email: optionalEmail,
    nationality: optionalText(60),
    birthplace: optionalText(80),
    maritalStatus: optionalText(40),
    occupation: optionalText(80),
    zip: optionalCep,
    street: optionalText(160),
    number: optionalText(20),
    complement: optionalText(120),
    district: optionalText(80),
    city: optionalText(80),
    state: optionalText(2),
    workAddress: optionalText(300),
    insurance: optionalText(80),
    insuranceNumber: optionalText(40),
    referredBy: optionalText(120),
    source: optionalText(60),
    previousDentist: optionalText(120),
    firstVisitAt: optionalDate,
    nextReviewAt: optionalDate,
    notes: optionalText(4000),
    guardians: z.array(guardianSchema).default([]),
  })
  .superRefine((d, ctx) => {
    if (d.birthDate) {
      const bd = parseDateOnly(d.birthDate)!;
      if (bd > new Date()) ctx.addIssue({ code: "custom", path: ["birthDate"], message: "Data no futuro." });
      const age = ageFrom(bd);
      if (age !== null && age < 18 && d.guardians.length === 0) {
        ctx.addIssue({ code: "custom", path: ["guardians"], message: "Paciente menor de idade: cadastre pelo menos um responsável legal." });
      }
    }
    if (!d.phone && !d.whatsapp && !d.email) {
      ctx.addIssue({ code: "custom", path: ["whatsapp"], message: "Informe ao menos uma forma de contato." });
    }
  });

export type PatientInput = z.input<typeof patientSchema>;
