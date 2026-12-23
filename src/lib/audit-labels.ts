// Descrição legível das ações registradas na auditoria.
const LABELS: Record<string, string> = {
  "auth.login": "Entrou no sistema",
  "auth.logout": "Saiu do sistema",
  "auth.login_failed": "Tentativa de acesso com senha errada",
  "auth.change_password": "Trocou a senha",
  "auth.revoke_session": "Encerrou uma sessão",
  "setup.create_account": "Criou a conta do consultório",
  "signup.create_clinic": "Abriu o consultório por convite",
  "invite.create": "Gerou convite para novo consultório",
  "invite.revoke": "Cancelou convite para novo consultório",
  "clinic.update": "Alterou o nome do consultório",
  "professional.create": "Cadastrou dados profissionais",
  "professional.update": "Alterou dados profissionais",
  "location.create": "Adicionou local de atendimento",
  "location.update": "Alterou local de atendimento",
  "location.activate": "Reativou local de atendimento",
  "location.deactivate": "Desativou local de atendimento",
  "procedure.create": "Adicionou procedimento",
  "procedure.update": "Alterou procedimento",
  "procedure.activate": "Reativou procedimento",
  "procedure.deactivate": "Desativou procedimento",
  "user.create": "Criou usuário",
  "user.update": "Alterou usuário",
  "patient.create": "Cadastrou paciente",
  "patient.import": "Importou pacientes de planilha",
  "patient.update": "Alterou cadastro de paciente",
  "patient.view": "Abriu prontuário",
  "patient.export": "Exportou dados do paciente",
  "guardian.create": "Adicionou responsável",
  "guardian.update": "Alterou responsável",
  "guardian.delete": "Removeu responsável",
  "form.anamnesis": "Registrou anamnese",
  "form.dental_inquiry": "Registrou inquérito odontológico",
  "form.clinical_exam": "Registrou exame clínico",
  "odontogram.record": "Registrou no odontograma",
  "evolution.create": "Criou evolução clínica",
  "evolution.update": "Editou rascunho de evolução",
  "evolution.finalize": "Finalizou evolução clínica",
  "evolution.amend": "Registrou correção de evolução",
  "evolution.discard": "Descartou rascunho de evolução",
  "evolution.ack": "Registrou ciência do paciente",
  "consent.create": "Registrou consentimento",
  "consent.revoke": "Registrou revogação de consentimento",
  "appointment.create": "Marcou consulta",
  "appointment.update": "Alterou consulta",
  "appointment.reschedule": "Remarcou consulta",
  "appointment.status": "Mudou a situação de consulta",
  "block.create": "Bloqueou horário na agenda",
  "block.delete": "Removeu bloqueio da agenda",
  "message.prepare": "Preparou mensagem de WhatsApp",
  "document.issue": "Emitiu documento",
  "document.void": "Anulou documento",
  "document.sign": "Registrou assinatura de documento",
  "document.sign_screen": "Colheu assinatura na tela",
  "document.download": "Baixou arquivo do paciente",
  "template.create": "Criou modelo de documento",
  "template.update": "Alterou modelo de documento",
  "template.delete": "Excluiu modelo de documento",
  "file.upload": "Anexou exame",
  "file.update": "Alterou dados de exame",
  "file.archive": "Arquivou exame",
  "file.restore": "Restaurou exame",
  "message.template": "Alterou modelo de mensagem",
  "communication.create": "Registrou contato com paciente",
  "report.export": "Exportou relatório",
  "plan.create": "Criou plano de tratamento",
  "plan.update": "Alterou dados do plano de tratamento",
  "plan.option.create": "Adicionou opção ao plano",
  "plan.option.update": "Alterou opção do plano",
  "plan.option.delete": "Excluiu opção do plano",
  "plan.status": "Mudou a situação do plano",
  "plan.approve": "Registrou aprovação do plano",
  "plan.item.done": "Marcou procedimento como realizado",
  "plan.item.undone": "Desmarcou procedimento realizado",
  "receivable.create": "Lançou conta a receber",
  "receivable.update": "Alterou conta a receber",
  "receivable.cancel": "Cancelou conta a receber",
  "payment.create": "Registrou pagamento",
  "payment.reverse": "Estornou pagamento",
  "expense.create": "Lançou despesa",
  "expense.update": "Alterou despesa",
  "expense.pay": "Marcou despesa como paga",
  "expense.delete": "Excluiu despesa",
  "product.create": "Cadastrou produto",
  "product.update": "Alterou produto",
  "stock.in": "Registrou entrada no estoque",
  "stock.out": "Registrou saída do estoque",
  "stock.adjust": "Ajustou saldo do estoque",
};

export function describeAction(action: string) {
  return LABELS[action] ?? action;
}

/** Áreas do filtro da auditoria, pelos prefixos das ações. */
export const AUDIT_AREAS = [
  { key: "acesso", label: "Acesso e usuários", prefixes: ["auth.", "user.", "setup."] },
  { key: "pacientes", label: "Pacientes e contatos", prefixes: ["patient.", "guardian.", "consent.", "communication.", "message."] },
  { key: "clinico", label: "Prontuário", prefixes: ["form.", "odontogram.", "evolution.", "file."] },
  { key: "agenda", label: "Agenda", prefixes: ["appointment.", "block."] },
  { key: "tratamentos", label: "Tratamentos", prefixes: ["plan."] },
  { key: "documentos", label: "Documentos", prefixes: ["document.", "template."] },
  { key: "financeiro", label: "Financeiro e relatórios", prefixes: ["receivable.", "payment.", "expense.", "report."] },
  { key: "estoque", label: "Estoque", prefixes: ["product.", "stock."] },
  { key: "config", label: "Configurações", prefixes: ["clinic.", "professional.", "location.", "procedure."] },
];

const text = (v: unknown) => {
  const s = v === null || v === undefined || v === "" ? "(vazio)" : typeof v === "object" ? JSON.stringify(v) : String(v);
  return s.length > 160 ? `${s.slice(0, 160)}…` : s;
};

/** Campos alterados entre o antes e o depois (ou só o depois, quando é um registro novo). */
export function diffChange(before: unknown, after: unknown) {
  const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
  const b = obj(before);
  const a = obj(after);
  if (!a) return b ? Object.entries(b).filter(([, v]) => v !== null && v !== "").map(([field, v]) => ({ field, before: text(v), after: "(removido)" })) : [];
  return Object.entries(a)
    .filter(([k, v]) => (b ? k in b ? JSON.stringify(b[k]) !== JSON.stringify(v) && String(b[k]) !== String(v) : true : v !== null && v !== ""))
    .map(([field, v]) => ({ field, before: b && field in b ? text(b[field]) : undefined, after: text(v) }));
}
