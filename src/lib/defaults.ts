// Configurações iniciais oferecidas no primeiro acesso. Tudo editável depois.

export const DEFAULT_MESSAGE_TEMPLATES = [
  {
    key: "confirmation",
    name: "Confirmação de consulta",
    body: "Olá, {{paciente.primeiroNome}}! Aqui é do consultório da {{profissional.nome}}. Sua consulta está marcada para {{consulta.data}} às {{consulta.hora}}, em {{consulta.local}}. Pode confirmar sua presença?",
  },
  {
    key: "reminder",
    name: "Lembrete de consulta",
    body: "Olá, {{paciente.primeiroNome}}! Passando para lembrar da sua consulta amanhã, {{consulta.data}}, às {{consulta.hora}}. Qualquer imprevisto, é só avisar por aqui.",
  },
  {
    key: "return",
    name: "Lembrete de retorno",
    body: "Olá, {{paciente.primeiroNome}}! Já está na hora da sua revisão odontológica. Vamos agendar um horário?",
  },
  {
    key: "followup",
    name: "Acompanhamento após procedimento",
    body: "Olá, {{paciente.primeiroNome}}! Como você está se sentindo após o procedimento de ontem? Se tiver qualquer desconforto, me avise.",
  },
  {
    key: "thanks",
    name: "Agradecimento",
    body: "{{paciente.primeiroNome}}, obrigada pela confiança! Foi um prazer cuidar do seu sorriso.",
  },
];

// Nomes de procedimentos comuns, sem preço: a dentista define os valores.
export const COMMON_PROCEDURES: { name: string; category: string; durationMin: number }[] = [
  { name: "Consulta de avaliação", category: "Clínica geral", durationMin: 40 },
  { name: "Profilaxia (limpeza)", category: "Prevenção", durationMin: 45 },
  { name: "Aplicação tópica de flúor", category: "Prevenção", durationMin: 20 },
  { name: "Selante", category: "Prevenção", durationMin: 30 },
  { name: "Restauração em resina – 1 face", category: "Dentística", durationMin: 45 },
  { name: "Restauração em resina – 2 faces", category: "Dentística", durationMin: 60 },
  { name: "Restauração em resina – 3 ou mais faces", category: "Dentística", durationMin: 75 },
  { name: "Clareamento de consultório", category: "Estética", durationMin: 90 },
  { name: "Clareamento caseiro (moldeiras)", category: "Estética", durationMin: 40 },
  { name: "Raspagem supragengival", category: "Periodontia", durationMin: 50 },
  { name: "Raspagem subgengival (por sextante)", category: "Periodontia", durationMin: 50 },
  { name: "Tratamento endodôntico – unirradicular", category: "Endodontia", durationMin: 90 },
  { name: "Tratamento endodôntico – birradicular", category: "Endodontia", durationMin: 100 },
  { name: "Tratamento endodôntico – multirradicular", category: "Endodontia", durationMin: 120 },
  { name: "Exodontia simples", category: "Cirurgia", durationMin: 50 },
  { name: "Exodontia de terceiro molar", category: "Cirurgia", durationMin: 75 },
  { name: "Coroa provisória", category: "Prótese", durationMin: 60 },
  { name: "Coroa definitiva", category: "Prótese", durationMin: 60 },
  { name: "Placa miorrelaxante", category: "Oclusão", durationMin: 40 },
  { name: "Ajuste oclusal", category: "Oclusão", durationMin: 30 },
  { name: "Urgência", category: "Clínica geral", durationMin: 40 },
  { name: "Retorno / revisão", category: "Clínica geral", durationMin: 30 },
];
