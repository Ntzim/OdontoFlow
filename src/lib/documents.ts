// Catálogo de documentos: rótulos, textos-modelo e marcadores.
// Os textos são pontos de partida editáveis. Nada aqui sugere medicamento, dose ou conduta:
// o receituário começa vazio e é escrito pela profissional.

export type DocKind =
  | "CHART"
  | "CERTIFICATE"
  | "ATTENDANCE"
  | "PRESCRIPTION"
  | "REFERRAL"
  | "EXAM_REQUEST"
  | "DENTAL_REPORT"
  | "CONTRACT"
  | "CONSENT_TCLE"
  | "TREATMENT_REFUSAL"
  | "DISCHARGE"
  | "ABANDONMENT"
  | "IMAGE_AUTHORIZATION"
  | "RECEIPT"
  | "DELIVERY_PROTOCOL"
  | "QUOTE"
  | "EXAM_REGISTRY";

export type DocMeta = {
  label: string;
  /** título impresso no papel timbrado (vazio = sem título, como no atestado de referência) */
  printTitle: string;
  /** quote: orçamento gerado a partir do plano de tratamento (não aparece no emissor avulso) */
  layout: "letterhead" | "chart" | "quote";
  group: "Clínicos" | "Termos" | "Administrativos";
  description: string;
  cid?: boolean;
  amount?: boolean;
  /** campos do termo com assinatura do paciente */
  patientSignature?: boolean;
  bodyHint?: string;
};

export const DOC_META: Record<DocKind, DocMeta> = {
  CHART: { label: "Prontuário completo", printTitle: "", layout: "chart", group: "Clínicos", description: "Ficha clínica, anamnese, planos, evoluções, inquérito, exame, odontograma e contrato, no modelo do consultório." },
  CERTIFICATE: { label: "Atestado", printTitle: "", layout: "letterhead", group: "Clínicos", description: "Afastamento de atividades, com CID opcional.", cid: true },
  ATTENDANCE: { label: "Declaração de comparecimento", printTitle: "Declaração de comparecimento", layout: "letterhead", group: "Clínicos", description: "Comprova presença na consulta, sem afastamento." },
  PRESCRIPTION: { label: "Receituário", printTitle: "Receituário", layout: "letterhead", group: "Clínicos", description: "Prescrição escrita pela profissional.", bodyHint: "Escreva a prescrição. O sistema não sugere medicamentos, doses nem posologia." },
  REFERRAL: { label: "Encaminhamento", printTitle: "Encaminhamento", layout: "letterhead", group: "Clínicos", description: "Encaminhamento a outro profissional ou especialidade." },
  EXAM_REQUEST: { label: "Solicitação de exames", printTitle: "Solicitação de exames", layout: "letterhead", group: "Clínicos", description: "Pedido de exames de imagem ou laboratoriais." },
  DENTAL_REPORT: { label: "Relatório odontológico", printTitle: "Relatório odontológico", layout: "letterhead", group: "Clínicos", description: "Relatório ou laudo sobre o tratamento." },
  CONTRACT: { label: "Contrato de prestação de serviços", printTitle: "Contrato de prestação de serviços odontológicos", layout: "chart", group: "Termos", description: "Contrato no modelo do consultório (cláusulas 1ª a 8ª).", amount: true },
  CONSENT_TCLE: { label: "Termo de consentimento (TCLE)", printTitle: "Termo de consentimento livre e esclarecido", layout: "letterhead", group: "Termos", description: "Consentimento para procedimento específico.", patientSignature: true },
  TREATMENT_REFUSAL: { label: "Termo de recusa de tratamento", printTitle: "Termo de recusa de tratamento", layout: "letterhead", group: "Termos", description: "Registra que o paciente recusou a conduta indicada.", patientSignature: true },
  DISCHARGE: { label: "Termo de alta", printTitle: "Termo de alta", layout: "letterhead", group: "Termos", description: "Conclusão do tratamento e orientações.", patientSignature: true },
  ABANDONMENT: { label: "Termo de abandono", printTitle: "Comunicado de abandono de tratamento", layout: "letterhead", group: "Termos", description: "Comunicação formal de abandono do tratamento." },
  IMAGE_AUTHORIZATION: { label: "Autorização de uso de imagem e voz", printTitle: "Autorização de uso de imagem e voz", layout: "letterhead", group: "Termos", description: "Uso de fotos clínicas com finalidade definida.", patientSignature: true },
  RECEIPT: { label: "Recibo", printTitle: "Recibo", layout: "letterhead", group: "Administrativos", description: "Recibo de pagamento com valor por extenso.", amount: true },
  QUOTE: { label: "Orçamento", printTitle: "Orçamento", layout: "quote", group: "Administrativos", description: "Gerado na tela do plano de tratamento, com as opções e valores." },
  EXAM_REGISTRY: { label: "Registro de exames complementares", printTitle: "Registro de exames complementares", layout: "letterhead", group: "Clínicos", description: "Lista os exames e imagens anexados ao prontuário." },
  DELIVERY_PROTOCOL: { label: "Protocolo de entrega", printTitle: "Protocolo de entrega de documentos", layout: "letterhead", group: "Administrativos", description: "Registra a entrega de exames ou documentos ao paciente.", patientSignature: true },
};

export const DOC_KINDS = Object.keys(DOC_META) as DocKind[];
export const isDocKind = (v: unknown): v is DocKind => typeof v === "string" && v in DOC_META;

export const CHART_SECTIONS = [
  { key: "ficha", label: "Ficha clínica e identificação" },
  { key: "anamnese", label: "Ficha de anamnese" },
  { key: "planos", label: "Planos de tratamento e consentimento" },
  { key: "evolucao", label: "Evolução e intercorrências" },
  { key: "inquerito", label: "Inquérito odontológico" },
  { key: "exame", label: "Exame clínico" },
  { key: "odontograma", label: "Odontograma" },
  { key: "contrato", label: "Contrato" },
] as const;
export type ChartSection = (typeof CHART_SECTIONS)[number]["key"];

export const PLACEHOLDERS: { key: string; label: string }[] = [
  { key: "paciente.nome", label: "Nome do paciente" },
  { key: "paciente.artigo", label: "“a” ou “o”, conforme o sexo informado" },
  { key: "paciente.cpf", label: "CPF do paciente" },
  { key: "paciente.rg", label: "RG do paciente" },
  { key: "paciente.nascimento", label: "Data de nascimento" },
  { key: "paciente.endereco", label: "Endereço do paciente" },
  { key: "responsavel.nome", label: "Responsável legal (ou o próprio paciente)" },
  { key: "profissional.nome", label: "Nome da profissional" },
  { key: "profissional.cro", label: "CRO com UF" },
  { key: "local.cidade", label: "Cidade do local de atendimento" },
  { key: "data", label: "Data por extenso" },
  { key: "data.curta", label: "Data dd/mm/aaaa" },
  { key: "valor", label: "Valor (recibo)" },
  { key: "valor.extenso", label: "Valor por extenso (recibo)" },
];

/** Textos-modelo padrão. A profissional pode salvar os seus em Documentos › Modelos. */
export const DEFAULT_BODIES: Record<DocKind, string> = {
  CHART: "",
  QUOTE: "",
  EXAM_REGISTRY: "Exames complementares de {{paciente.nome}} que integram o prontuário odontológico:\n\n[lista de exames]",
  CONTRACT: "",
  CERTIFICATE:
    "Atesto, para os devidos fins, que {{paciente.artigo}} paciente {{paciente.nome}} compareceu a atendimento odontológico nesta data para realização de [procedimento], necessitando de afastamento de suas atividades [laborais / escolares] durante [o período], para realização do tratamento e recuperação.",
  ATTENDANCE:
    "Declaro, para os devidos fins, que {{paciente.artigo}} paciente {{paciente.nome}} esteve presente em atendimento odontológico nesta data, das [hh:mm] às [hh:mm].",
  PRESCRIPTION: "",
  REFERRAL:
    "Encaminho {{paciente.artigo}} paciente {{paciente.nome}} para avaliação e conduta em [especialidade].\n\nMotivo: [descrever]\n\nColoco-me à disposição para troca de informações sobre o caso.",
  EXAM_REQUEST: "Solicito para {{paciente.artigo}} paciente {{paciente.nome}} o(s) seguinte(s) exame(s):\n\n[exames]\n\nIndicação clínica: [descrever]",
  DENTAL_REPORT: "Relato, para os devidos fins, que {{paciente.artigo}} paciente {{paciente.nome}} encontra-se em acompanhamento odontológico neste consultório.\n\n[descrever]",
  CONSENT_TCLE:
    "Eu, {{responsavel.nome}}, declaro que fui informado(a) pela {{profissional.nome}}, {{profissional.cro}}, de forma clara e em linguagem acessível, sobre o procedimento de [procedimento], a ser realizado em {{paciente.nome}}.\n\nForam explicados os objetivos, os benefícios esperados, os riscos e possíveis complicações, as alternativas de tratamento disponíveis e as consequências de não realizar o procedimento. Tive a oportunidade de fazer perguntas e todas foram respondidas.\n\nEstou ciente de que a Odontologia não é uma ciência exata e de que os resultados dependem também da resposta biológica e da colaboração do paciente, incluindo o cumprimento das orientações e o comparecimento às consultas.\n\nAutorizo a realização do procedimento e sei que posso revogar este consentimento a qualquer momento antes de sua execução.",
  TREATMENT_REFUSAL:
    "Eu, {{responsavel.nome}}, declaro que fui informado(a) pela {{profissional.nome}}, {{profissional.cro}}, sobre a indicação de [tratamento] para {{paciente.nome}}, bem como sobre os riscos e as consequências de não realizá-lo.\n\nMesmo assim, por decisão própria, recuso o tratamento indicado, assumindo a responsabilidade por essa decisão.",
  DISCHARGE:
    "Declaro que o tratamento odontológico de {{paciente.nome}} foi concluído nesta data, conforme o plano de tratamento aprovado.\n\nO paciente recebeu as orientações de higiene e cuidados, e foi recomendado retorno para revisão em [prazo].",
  ABANDONMENT:
    "Comunicamos que {{paciente.artigo}} paciente {{paciente.nome}} não compareceu às consultas agendadas desde [data], sem justificativa, caracterizando o abandono do tratamento conforme contrato de prestação de serviços.\n\nInformamos que a interrupção do tratamento pode trazer prejuízos à saúde bucal e solicitamos contato para retomada ou encerramento formal.",
  IMAGE_AUTHORIZATION:
    "Eu, {{responsavel.nome}}, autorizo a {{profissional.nome}}, {{profissional.cro}}, a utilizar imagens (fotografias, vídeos e radiografias) e a voz de {{paciente.nome}} obtidas durante o tratamento, para a finalidade de [documentação clínica / ensino / publicação científica / divulgação profissional], preservando a identidade sempre que possível.\n\nEsta autorização é gratuita e pode ser revogada a qualquer momento, mediante comunicação por escrito.",
  RECEIPT: "Recebi de {{responsavel.nome}} a importância de {{valor}} ({{valor.extenso}}), referente aos serviços odontológicos prestados a {{paciente.nome}}: [descrição dos serviços].",
  DELIVERY_PROTOCOL: "Declaro que recebi da {{profissional.nome}} os seguintes documentos referentes a {{paciente.nome}}:\n\n[documentos]",
};

export type FillContext = {
  patient: { fullName: string; sex?: string | null; cpf?: string | null; rg?: string | null; birthDate?: string | null; address?: string | null };
  guardian?: string | null;
  professional: { name: string; cro: string };
  city: string;
  date: Date;
  amount?: number | null;
};

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function longDate(d: Date) {
  const parts = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "numeric", year: "numeric" }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return `${get("day")} de ${MONTHS[get("month") - 1]} de ${get("year")}`;
}

export function article(sex?: string | null) {
  return sex === "Feminino" ? "a" : sex === "Masculino" ? "o" : "o(a)";
}

/** Substitui marcadores {{...}}. Marcadores desconhecidos ficam como estão, para a profissional ver. */
export function fillTemplate(body: string, c: FillContext, moneyFmt: (n: number) => string, words: (n: number) => string) {
  const map: Record<string, string> = {
    "paciente.nome": c.patient.fullName,
    "paciente.artigo": article(c.patient.sex),
    "paciente.cpf": c.patient.cpf ?? "[CPF]",
    "paciente.rg": c.patient.rg ?? "[RG]",
    "paciente.nascimento": c.patient.birthDate ?? "[data de nascimento]",
    "paciente.endereco": c.patient.address ?? "[endereço]",
    "responsavel.nome": c.guardian ?? c.patient.fullName,
    "profissional.nome": c.professional.name,
    "profissional.cro": c.professional.cro,
    "local.cidade": c.city,
    data: longDate(c.date),
    "data.curta": new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(c.date),
    // Sem valor informado ainda (pré-preenchimento), os marcadores de valor ficam para depois.
    ...(c.amount !== undefined
      ? { valor: c.amount != null ? moneyFmt(c.amount) : "[valor]", "valor.extenso": c.amount != null ? words(c.amount) : "[valor por extenso]" }
      : {}),
  };
  return body.replace(/\{\{\s*([a-z.]+)\s*\}\}/gi, (m, k: string) => map[k] ?? m);
}

/** Trechos entre colchetes ainda não preenchidos, como [procedimento]. */
export function pendingBlanks(text: string) {
  return [...new Set(text.match(/\[[^\]\n]{1,60}\]/g) ?? [])];
}

/** Documentos que levam a assinatura do paciente: emitidos, ainda falta assinar. */
export const needsSignature = (type: string) => type === "CONTRACT" || Boolean(DOC_META[type as DocKind]?.patientSignature);
export const docStatus = (d: { type: string; status: "ISSUED" | "SIGNED" | "VOIDED" }) =>
  d.status === "ISSUED" && needsSignature(d.type) ? ({ label: "Aguardando assinatura", tone: "aviso" } as const) : { label: DOC_STATUS_LABEL[d.status], tone: DOC_STATUS_TONE[d.status] };

export const DOC_STATUS_LABEL = { ISSUED: "Emitido", SIGNED: "Assinado", VOIDED: "Anulado" } as const;
export const DOC_STATUS_TONE = { ISSUED: "info", SIGNED: "ok", VOIDED: "erro" } as const;

// ─── Assinatura na tela ───────────────────────────────────────────────────

export const SIGNER_RELATIONS = ["Paciente", "Responsável legal"] as const;

export type ScreenSignature = {
  method: "SCREEN"; signer: string; relation: (typeof SIGNER_RELATIONS)[number]; at: string; statement: string;
  documentSha256: string; sheetSha256: string; collectedBy: string; ip: string | null; userAgent: string | null;
};

/** Declaração impressa na folha de assinatura (a mesma que a pessoa aceita na tela). */
export function signatureStatement(d: { signer: string; relation: string; patient: string; title: string; issuedAt: string }) {
  const who = d.relation === "Paciente" ? `${d.signer}, paciente` : `${d.signer}, responsável legal por ${d.patient}`;
  return `Eu, ${who}, declaro que li o documento "${d.title}", emitido em ${d.issuedAt}, que pude tirar minhas dúvidas e que concordo com o seu conteúdo. Assino abaixo, na tela do dispositivo do consultório.`;
}
