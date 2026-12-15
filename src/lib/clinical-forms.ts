// Definição dos formulários clínicos. Segue o conteúdo do prontuário de referência
// ("Prontuario Ana Laura Perini.pdf"): ficha de anamnese, questionário de saúde e
// inquérito odontológico, mais o exame clínico. A mesma definição é usada na tela,
// na validação do servidor e na geração do PDF.

export type YesNo = { answer?: "yes" | "no" | ""; detail?: string };

export type FieldSpec =
  | { key: string; type: "text"; label: string; placeholder?: string; span?: 1 | 2 }
  | { key: string; type: "textarea"; label: string; placeholder?: string; rows?: number; span?: 1 | 2 }
  | { key: string; type: "date"; label: string }
  | { key: string; type: "yesno"; label: string; detailLabel?: string; alwaysDetail?: boolean; hint?: string; alert?: boolean }
  | { key: string; type: "check"; label: string }
  | { key: string; type: "choice"; label: string; options: { value: string; label: string }[] };

export type SectionSpec = { title: string; description?: string; layout?: "grid" | "list" | "checks"; fields: FieldSpec[] };
export type FormSpec = { type: "ANAMNESIS" | "DENTAL_INQUIRY" | "CLINICAL_EXAM"; title: string; sections: SectionSpec[]; declaration?: string };

export const ANAMNESIS_SPEC: FormSpec = {
  type: "ANAMNESIS",
  title: "Ficha de anamnese",
  sections: [
    {
      title: "Queixa principal",
      fields: [
        { key: "complaint", type: "textarea", label: "Queixa principal", rows: 3, span: 2, placeholder: "O que trouxe o paciente ao consultório, nas palavras dele" },
        { key: "currentIllness", type: "textarea", label: "Evolução da doença atual", rows: 3, span: 2, placeholder: "Quando começou, como evoluiu, o que piora ou melhora" },
      ],
    },
    {
      title: "Questionário de saúde",
      layout: "list",
      fields: [
        { key: "disease", type: "yesno", label: "Sofre de alguma doença?", detailLabel: "Qual(is)?" },
        { key: "medicalTreatment", type: "yesno", label: "Está em tratamento médico atualmente?", detailLabel: "Qual tratamento?" },
        { key: "pregnant", type: "yesno", label: "Gravidez", hint: "Quando aplicável", detailLabel: "Semanas / observações", alert: true },
        { key: "medication", type: "yesno", label: "Está fazendo uso de alguma medicação?", detailLabel: "Qual(is)? Dose e frequência" },
        { key: "allergy", type: "yesno", label: "Teve alergia?", detailLabel: "A quê? (medicamentos, látex, alimentos…)", alert: true },
        { key: "surgery", type: "yesno", label: "Já foi operado?", detailLabel: "Qual cirurgia e quando?" },
        { key: "healing", type: "yesno", label: "Teve problemas com a cicatrização?", detailLabel: "Detalhes" },
        { key: "anesthesia", type: "yesno", label: "Teve problemas com a anestesia?", detailLabel: "O que aconteceu?", alert: true },
        { key: "bleeding", type: "yesno", label: "Teve problemas de hemorragia?", detailLabel: "Detalhes", alert: true },
      ],
    },
    {
      title: "Sofre de alguma das seguintes doenças?",
      layout: "list",
      fields: [
        { key: "rheumaticFever", type: "yesno", label: "Febre reumática", detailLabel: "Detalhes" },
        { key: "cardiac", type: "yesno", label: "Problemas cardíacos", detailLabel: "Qual? (arritmia, sopro, prótese valvar…)", alert: true },
        { key: "renal", type: "yesno", label: "Problemas renais", detailLabel: "Detalhes" },
        { key: "gastric", type: "yesno", label: "Problemas gástricos", detailLabel: "Detalhes" },
        { key: "respiratory", type: "yesno", label: "Problemas respiratórios", detailLabel: "Detalhes (asma, bronquite…)" },
        { key: "allergic", type: "yesno", label: "Problemas alérgicos", detailLabel: "Detalhes" },
        { key: "articular", type: "yesno", label: "Problemas articulares ou reumatismo", detailLabel: "Detalhes" },
        { key: "diabetes", type: "yesno", label: "Diabetes", detailLabel: "Tipo, controle, última glicemia", alert: true },
        { key: "hypertension", type: "yesno", label: "Hipertensão arterial", detailLabel: "Controlada? Medicação?", alert: true },
      ],
    },
    {
      title: "Histórico e hábitos",
      fields: [
        { key: "physician", type: "text", label: "Nome do médico assistente / telefone", span: 2 },
        { key: "habits", type: "textarea", label: "Hábitos", rows: 2, placeholder: "Tabagismo, etilismo, atividade física, outros", span: 2 },
        { key: "familyHistory", type: "textarea", label: "Antecedentes familiares", rows: 2, span: 2 },
        { key: "otherNotes", type: "textarea", label: "Outras observações importantes", rows: 3, span: 2 },
      ],
    },
  ],
  declaration: "Declaro que as informações acima prestadas são totalmente verdadeiras.",
};

export const DENTAL_INQUIRY_SPEC: FormSpec = {
  type: "DENTAL_INQUIRY",
  title: "Inquérito odontológico",
  sections: [
    {
      title: "Histórico odontológico",
      fields: [
        { key: "lastVisitDate", type: "date", label: "Data do último atendimento" },
        { key: "lastVisitStatus", type: "choice", label: "Tratamento anterior", options: [{ value: "completo", label: "Completo" }, { value: "incompleto", label: "Incompleto" }] },
        { key: "negativeExperience", type: "yesno", label: "Experiência negativa no tratamento odontológico?", detailLabel: "Qual?" },
      ],
    },
    {
      title: "Hábitos",
      layout: "checks",
      fields: [
        { key: "nailBiting", type: "check", label: "Roer unhas" },
        { key: "mouthBreathing", type: "check", label: "Respirar pela boca" },
        { key: "chimarrao", type: "check", label: "Tomar chimarrão" },
        { key: "pacifier", type: "check", label: "Chupar bico / dedo (sucção)" },
        { key: "penBiting", type: "check", label: "Morder caneta / lápis" },
        { key: "bruxism", type: "check", label: "Ranger os dentes (bruxismo)" },
        { key: "bruxismWhen", type: "choice", label: "Bruxismo", options: [{ value: "dia", label: "De dia" }, { value: "noite", label: "À noite" }, { value: "ambos", label: "Dia e noite" }] },
        { key: "otherHabits", type: "text", label: "Outros hábitos", span: 2 },
      ],
    },
    {
      title: "Higiene bucal",
      layout: "checks",
      fields: [
        { key: "floss", type: "check", label: "Fio / fita dental" },
        { key: "interdental", type: "check", label: "Escova interdental" },
        { key: "singleTuft", type: "check", label: "Unitufo / bitufo" },
        { key: "toothpick", type: "check", label: "Palito" },
        { key: "brushType", type: "choice", label: "Escova", options: [{ value: "macia", label: "Macia" }, { value: "media", label: "Média" }, { value: "dura", label: "Dura" }] },
        { key: "brushingFrequency", type: "text", label: "Escovações por dia" },
        { key: "toothpaste", type: "text", label: "Creme dental", span: 2 },
      ],
    },
    {
      title: "Flúor",
      layout: "checks",
      fields: [
        { key: "fluorideGel", type: "check", label: "Gel" },
        { key: "fluorideToothpaste", type: "check", label: "Creme dental" },
        { key: "fluorideRinse", type: "check", label: "Bochecho" },
        { key: "fluorideWater", type: "check", label: "Água fluoretada" },
      ],
    },
    {
      title: "Dieta",
      fields: [
        { key: "snacks", type: "yesno", label: "Ingere alimentos / bebidas entre as refeições?", detailLabel: "O quê, com que frequência?" },
        { key: "dietNotes", type: "textarea", label: "Hábitos alimentares", rows: 2, span: 2, placeholder: "Açúcar, bebidas ácidas, refrigerantes…" },
      ],
    },
    {
      title: "Tecidos moles",
      fields: [{ key: "softTissues", type: "textarea", label: "Avaliação dos tecidos moles", rows: 3, span: 2 }],
    },
  ],
  declaration:
    "Assumo inteira responsabilidade pelas informações aqui prestadas, bem como autorizo o(s) profissional(is) a realizar(em) todos os procedimentos necessários para o meu tratamento.",
};

export const CLINICAL_EXAM_SPEC: FormSpec = {
  type: "CLINICAL_EXAM",
  title: "Exame clínico",
  sections: [
    {
      title: "Exame",
      fields: [
        { key: "extraoral", type: "textarea", label: "Exame extraoral", rows: 3, placeholder: "Face, simetria, ATM, linfonodos, lábios" },
        { key: "intraoral", type: "textarea", label: "Exame intraoral", rows: 3 },
        { key: "softTissues", type: "textarea", label: "Tecidos moles", rows: 3, placeholder: "Mucosa, língua, assoalho, palato, gengiva" },
        { key: "periodontium", type: "textarea", label: "Periodonto", rows: 3, placeholder: "Sangramento, bolsas, recessões, mobilidade" },
        { key: "occlusion", type: "textarea", label: "Oclusão", rows: 3, placeholder: "Classe de Angle, sobremordida, sobressaliência, desgastes" },
        { key: "teethAssessment", type: "textarea", label: "Avaliação dos dentes", rows: 3 },
      ],
    },
    {
      title: "Conclusão",
      fields: [
        { key: "hypotheses", type: "textarea", label: "Hipóteses diagnósticas", rows: 3 },
        { key: "diagnosis", type: "textarea", label: "Diagnóstico", rows: 3 },
        { key: "observations", type: "textarea", label: "Observações clínicas", rows: 3, span: 2 },
      ],
    },
  ],
};

export const SPECS = { ANAMNESIS: ANAMNESIS_SPEC, DENTAL_INQUIRY: DENTAL_INQUIRY_SPEC, CLINICAL_EXAM: CLINICAL_EXAM_SPEC } as const;

/** Mantém só os campos conhecidos e com o tipo certo (o servidor nunca grava chaves arbitrárias). */
export function sanitizeFormData(spec: FormSpec, raw: unknown) {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max).trim() : "");
  for (const section of spec.sections) {
    for (const f of section.fields) {
      const v = input[f.key];
      switch (f.type) {
        case "text":
          out[f.key] = str(v, 500);
          break;
        case "textarea":
          out[f.key] = str(v, 5000);
          break;
        case "date":
          out[f.key] = typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
          break;
        case "check":
          out[f.key] = v === true;
          break;
        case "choice":
          out[f.key] = f.options.some((o) => o.value === v) ? v : "";
          break;
        case "yesno": {
          const y = (v && typeof v === "object" ? v : {}) as YesNo;
          out[f.key] = { answer: y.answer === "yes" || y.answer === "no" ? y.answer : "", detail: str(y.detail, 1000) };
          break;
        }
      }
    }
  }
  out.declarationAccepted = input.declarationAccepted === true;
  out.declaredBy = str(input.declaredBy, 160);
  out.place = str(input.place, 120);
  return out;
}

/** Quantos campos foram preenchidos (para mostrar o progresso). */
export function filledCount(spec: FormSpec, data: Record<string, unknown> | null) {
  if (!data) return { filled: 0, total: spec.sections.reduce((a, s) => a + s.fields.length, 0) };
  let filled = 0;
  let total = 0;
  for (const s of spec.sections)
    for (const f of s.fields) {
      total++;
      const v = data[f.key];
      if (f.type === "yesno" ? (v as YesNo)?.answer : f.type === "check" ? v === true : typeof v === "string" && v.trim()) filled++;
    }
  return { filled, total };
}
