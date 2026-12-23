import type { Metadata } from "next";

export const metadata: Metadata = { title: "Política de privacidade" };

export default function PrivacyPage() {
  return (
    <>
      <h1>Política de privacidade</h1>
      <p>O OdontoFlow guarda dados pessoais e dados de saúde, que a Lei Geral de Proteção de Dados (Lei 13.709/2018, a LGPD) trata como sensíveis. Esta página explica quem decide sobre esses dados, o que fazemos com eles e como os protegemos.</p>

      <h2>1. Quem é quem</h2>
      <ul>
        <li><b>O consultório é o controlador</b> dos dados dos pacientes: decide o que cadastrar, para quê e por quanto tempo, e responde ao paciente.</li>
        <li><b>O OdontoFlow é o operador</b>: trata esses dados só para prestar o serviço, seguindo as instruções do consultório.</li>
        <li>Para os dados de quem usa o sistema (nome, e-mail, acessos), o OdontoFlow é o controlador.</li>
      </ul>

      <h2>2. Que dados guardamos</h2>
      <ul>
        <li>Do consultório e das usuárias: nome, e-mail, CRO, logo, assinatura digitalizada, registros de acesso (data, hora, endereço de rede e navegador).</li>
        <li>Dos pacientes e responsáveis, conforme o consultório cadastra: identificação, contato, endereço, convênio, anamnese, prontuário, odontograma, exames e imagens, documentos, consultas, pagamentos e consentimentos.</li>
      </ul>

      <h2>3. Para que usamos</h2>
      <p>Só para fazer o sistema funcionar para o consultório: mostrar, guardar, gerar documentos, fazer cópias de segurança e manter a segurança. Não vendemos, não alugamos e não usamos os dados dos pacientes para publicidade. Não enviamos mensagens aos pacientes: o sistema só prepara a mensagem, e quem envia é o consultório, com a autorização do paciente.</p>

      <h2>4. Onde ficam e quem mais tem acesso</h2>
      <p>Os dados ficam em servidores contratados de provedores de nuvem, que podem estar fora do Brasil. Nesses casos, exigimos dos provedores garantias de segurança compatíveis com a LGPD. Os arquivos de exames e documentos ficam em armazenamento privado, nunca em endereço público, e as cópias de segurança são cifradas.</p>
      <p>Só têm acesso aos dados de um consultório as pessoas que ele mesmo cadastrou. Um consultório nunca vê os dados de outro.</p>

      <h2>5. Como protegemos</h2>
      <ul>
        <li>Conexão sempre cifrada (HTTPS).</li>
        <li>Senhas guardadas com resumo criptográfico; ninguém, nem nós, consegue lê-las.</li>
        <li>A sessão encerra sozinha depois de um tempo sem uso, e a conta é travada por alguns minutos depois de várias senhas erradas.</li>
        <li>Permissões por função: recepção não lê o prontuário, por exemplo.</li>
        <li>Histórico de auditoria de tudo o que é criado, alterado ou consultado de forma sensível.</li>
      </ul>

      <h2>6. Por quanto tempo</h2>
      <p>Enquanto o consultório usar o serviço. O prontuário odontológico deve ser guardado pelo prazo exigido pelas normas profissionais; por isso, registros clínicos não são apagados pelo sistema. Ao encerrar o uso, o consultório recebe uma cópia dos dados.</p>

      <h2>7. Direitos dos pacientes</h2>
      <p>O paciente pode pedir acesso, correção, cópia dos seus dados e informações sobre o uso deles. O pedido deve ser feito ao consultório, que é o controlador. O sistema permite exportar os dados de cada paciente e registrar e revogar consentimentos.</p>

      <h2>8. Incidentes</h2>
      <p>Se houver um incidente de segurança que possa causar risco ou dano, avisaremos os consultórios afetados, para que possam comunicar os pacientes e a Autoridade Nacional de Proteção de Dados quando for o caso.</p>
    </>
  );
}
