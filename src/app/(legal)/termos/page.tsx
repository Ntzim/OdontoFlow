import type { Metadata } from "next";

export const metadata: Metadata = { title: "Termos de uso" };

export default function TermsPage() {
  return (
    <>
      <h1>Termos de uso</h1>
      <p>Estes termos valem para quem abre um consultório no OdontoFlow e para as pessoas que esse consultório cadastra como usuárias. Ao criar a conta, a responsável pelo consultório declara que leu e aceita estes termos e a política de privacidade.</p>

      <h2>1. O que é o serviço</h2>
      <p>O OdontoFlow é um sistema para organizar o consultório odontológico: cadastro de pacientes, prontuário, odontograma, planos de tratamento, agenda, financeiro, estoque, exames e emissão de documentos. Cada consultório tem os próprios dados, separados dos demais.</p>

      <h2>2. Responsabilidade clínica</h2>
      <p>O sistema registra e organiza o que a profissional informa. Ele não diagnostica, não prescreve e não define tratamentos. Diagnóstico, prescrição, conteúdo dos documentos e a guarda do prontuário pelo prazo exigido são responsabilidade da cirurgiã-dentista, conforme o Código de Ética Odontológica e as normas do Conselho Federal de Odontologia.</p>
      <p>A assinatura feita na tela do sistema é uma assinatura eletrônica simples. Ela não substitui a assinatura com certificado digital ICP-Brasil quando a lei a exigir.</p>

      <h2>3. Contas e acesso</h2>
      <ul>
        <li>Cada pessoa usa a própria conta. Não compartilhe senha.</li>
        <li>A responsável pelo consultório decide quem entra e com qual função, e pode bloquear acessos a qualquer momento.</li>
        <li>Tudo o que é feito no sistema fica registrado no histórico de auditoria do consultório.</li>
        <li>Avise imediatamente se suspeitar que alguém usou a sua conta.</li>
      </ul>

      <h2>4. Uso permitido</h2>
      <p>Use o sistema só para a atividade do consultório e com dados que você pode tratar legalmente. Não é permitido tentar acessar dados de outro consultório, burlar as proteções do sistema ou usá-lo para enviar mensagens a quem não autorizou.</p>

      <h2>5. Os dados são do consultório</h2>
      <p>Os dados que o consultório cadastra pertencem a ele. O OdontoFlow os guarda e processa só para prestar o serviço, como descrito na política de privacidade. O consultório pode exportar os dados dos pacientes a qualquer momento e pedir uma cópia completa ao encerrar o uso.</p>

      <h2>6. Registros clínicos não se apagam</h2>
      <p>Evoluções finalizadas, versões de anamnese e documentos emitidos não podem ser apagados pelo sistema. Correções viram um novo registro, e o anterior continua guardado. Isso protege a profissional e o paciente.</p>

      <h2>7. Disponibilidade e cópias de segurança</h2>
      <p>Fazemos cópias de segurança automáticas e cifradas e trabalhamos para manter o sistema no ar, mas podem ocorrer interrupções para manutenção ou por falhas de terceiros. Quando o sistema não confirma que guardou uma informação, ele avisa na tela.</p>

      <h2>8. Encerramento</h2>
      <p>O consultório pode deixar de usar o serviço quando quiser. Ao encerrar, entregamos uma cópia dos dados e, depois do prazo combinado, apagamos o que não precisamos guardar por lei. Contas usadas em desacordo com estes termos podem ser suspensas.</p>

      <h2>9. Mudanças nestes termos</h2>
      <p>Se estes termos mudarem, avisaremos antes, e a data da versão no fim desta página será atualizada.</p>
    </>
  );
}
