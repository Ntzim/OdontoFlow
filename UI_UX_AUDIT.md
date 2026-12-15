# Auditoria de UI/UX: OdontoFlow

Data: 15/12/2026. As seções A a E são o diagnóstico, feito antes de qualquer alteração no código. **A seção F traz o que foi executado e a nova medição: de 5,9 para 7,9.**

## Como foi medido

A auditoria rodou em uma cópia isolada, com banco próprio e 26 pacientes fictícios. Os dados reais do consultório não foram lidos nem alterados.

| O quê | Como |
|---|---|
| Telas | 50 rotas/visões autenticadas e o login, com capturas em 1920, 1024, 768 e 390 px, além de 1440 nos temas claro e escuro |
| Responsividade | Transbordo horizontal medido em 1920, 1440, 1366, 1024, 768 e 390 px |
| Acessibilidade | axe-core (regras WCAG 2.0 a 2.2, níveis A e AA) em cada tela: 1440 claro, 1440 escuro e 390 claro |
| Comportamento | Roteiros de navegador para cadastro, agenda, prontuário, tratamento, documentos, financeiro e estoque |
| Código | Leitura dos componentes, tokens e páginas |

**Limites:** não houve teste com dentistas, com leitor de tela real nem com aparelho físico. As notas são avaliação heurística apoiada nas medições. "Passos" são contados no caminho mais curto. O axe encontra só parte dos problemas de acessibilidade.

---

## A. Resumo executivo

**Nota geral: 5,9 / 10 (Precisa melhorar).**

O sistema está completo e funciona: os 12 módulos salvam dados de verdade, não há tela estática nem botão morto. O visual é coerente. O que segura a nota são problemas de segurança do trabalho clínico, legibilidade e uso no celular.

| Categoria | Peso | Nota | Evidência principal |
|---|---:|---:|---|
| Consistência visual | 15% | 7,0 | Componentes e cores centralizados, mas 22 tamanhos de letra soltos e 4 alturas de botão |
| Usabilidade | 20% | 6,0 | Fluxos completos, com perda silenciosa de texto clínico e passos repetidos |
| Hierarquia visual | 10% | 5,5 | Dashboard com 9 indicadores e 7 painéis do mesmo peso; "Consultas na semana" aparece 3 vezes |
| Navegação | 10% | 6,5 | Menu claro; 12 abas do paciente não cabem em 1440 px; um cartão leva à visão errada |
| Formulários e interações | 10% | 5,0 | Sem aviso de alterações não salvas, erros não associados aos campos, foco não vai ao erro |
| Responsividade | 10% | 5,5 | 5 telas transbordam em 390 px e 1 em 1024 px; barra de salvar cobre o formulário no celular |
| Acessibilidade | 10% | 4,5 | Contraste reprovado nas 50 telas |
| Experiência odontológica | 10% | 6,5 | Versões, evolução imutável, alergia em destaque; odontograma cortado em 1440 px |
| Microinterações | 5% | 5,5 | Estado "Salvando…" em tudo; sucesso some ou fica fora da vista |

Conta: 1,05 + 1,20 + 0,55 + 0,65 + 0,50 + 0,55 + 0,45 + 0,65 + 0,275 = **5,875**.

**Principais problemas**

1. **Perda de texto clínico.** Anamnese, evolução e cadastro são descartados sem aviso ao clicar em outra aba ou menu. Reproduzido nos três.
2. **Odontograma cortado.** Em 1440 px, os dentes 28 e 38 ficam fora da área visível, sem indicação de que há mais.
3. **Texto de apoio ilegível.** O cinza usado em datas, rótulos e dicas tem contraste de 3,02:1 (o mínimo é 4,5:1).
4. **Celular.** A barra de salvar da anamnese vira um bloco que cobre os campos.
5. **Dashboard não responde "o que faço agora".** Não destaca quem está em atendimento, quem é o próximo, nem o que está vencido.

**Pontos fortes**

- Evolução finalizada não muda; correção vira novo registro ligado ao original.
- Alergia e condições de risco aparecem no topo de todas as abas do paciente.
- Documentos já vêm preenchidos, com pré-visualização e aviso do que falta completar.
- Conflito de agenda e horário bloqueado são barrados com mensagem que diz como resolver.
- Cancelar consulta, anular documento e estornar pagamento pedem motivo e ficam registrados.
- Faturamento, recebido, a receber e lucro são separados e explicados.
- Teclado: foco visível nos elementos da navegação e dos menus testados.

**Maturidade:** produto funcional em estágio de beta avançado. Precisa de acabamento de segurança, leitura e celular antes de ser vendido a outros consultórios.

### Implementado e pendente

| Situação | Itens |
|---|---|
| Implementado | Os 12 módulos do menu, papéis de acesso, auditoria, cópia de segurança, PDFs, tema escuro, busca global |
| Existe, com limitação | Remarcar (só por formulário), WhatsApp (abre a conversa; não envia sozinho, por decisão de projeto) |
| Não existe | Situação "paciente chegou / aguardando", assinatura digital na tela, preenchimento de endereço pelo CEP, agenda por arrastar, confirmação automática de consulta |

---

## B. Auditoria por módulo

Cada módulo responde às perguntas de uso: objetivo claro, próxima ação evidente, excesso, passos, retorno e correção.

### Dashboard: 5,5
- **Problemas:** 9 cartões e 7 painéis sem prioridade; "consultas na semana" repetido 3 vezes; dois botões primários iguais ("Cadastrar paciente" e "Novo paciente"); no celular são 4,6 telas até o fim e a agenda do dia só aparece depois de todos os cartões.
- **Evidências:** altura de 2,1 telas em 1440 px; cartão da semana abre `/agenda?visao=semana`, mas a Agenda lê `?v=`, então abre no Dia; transborda 37 px em 390 px.
- **Perguntas do dia:** consultas de hoje, retornos e recebido no mês são respondidos. Quem está em atendimento e quanto está vencido, não. "Quem está aguardando" não tem resposta possível: o sistema não guarda a chegada do paciente.
- **Impacto:** a dentista precisa abrir a Agenda para saber quem é o próximo.
- **Solução:** "Hoje" como bloco principal (em atendimento, próximo, restante do dia), cartões reduzidos ao que exige ação, vencidos visíveis.

### Agenda: 6,5
- **Problemas:** consultas canceladas e faltas dividem a coluna e espremem as ativas na visão Semana ("M…", "K…"); no celular a Semana mostra 3 dos 7 dias; a legenda ocupa espaço fixo; o bloqueio é removido sem confirmação, por um botão de 16 px.
- **Evidências:** captura da semana; axe aponta de 12 a 20 horários com área de clique menor que 24 px.
- **Pontos fortes:** clicar num horário livre já abre a marcação com dia e hora; linha do horário atual; conflito barrado.
- **Solução:** canceladas fora da disputa por espaço, alvo maior, confirmação ao remover bloqueio, Dia como padrão no celular (já é).

### Pacientes (lista e cadastro): 6,5
- **Problemas:** 31 campos numa página para uma ação que só exige o nome; CPF e telefone sem máscara durante a digitação; foco não começa no nome; no celular a tabela esconde contato e situação atrás de rolagem lateral.
- **Evidências:** cadastro com 2,4 telas em 1440 px e 4,5 em 390 px; depois de erro, o foco fica em `BODY`.
- **Solução:** separar essencial de complementar (recolhido), máscara, foco no nome e no primeiro erro, lista legível no celular.

### Ficha do paciente: 6,0
- **Problemas:** 12 abas, das quais 4 ficam fora da vista em 1440 px sem indicação; o cabeçalho só oferece WhatsApp, sem "Agendar" nem "Registrar atendimento"; estorno aparece na linha do tempo com o ícone verde de pagamento.
- **Evidências:** capturas em 1440 px; o botão "Registrar atendimento" só existe na Visão geral.
- **Solução:** ações principais no cabeçalho, indicação de mais abas, rótulos mais curtos.

### Prontuário, anamnese e evolução: 5,5
- **Problemas:** perda silenciosa ao sair; barra de salvar cobre campos no celular; Sim/Não com 32 px de altura; a evolução não aproveita o procedimento da consulta.
- **Evidências:** roteiro digitou, trocou de aba e voltou: campo vazio e nenhum aviso. Anamnese tem 7,1 telas no celular.
- **Impacto:** é o único problema que pode fazer sumir informação de saúde.
- **Solução:** aviso ao sair com alterações, indicador "Alterações não salvas", botões maiores, procedimento preenchido a partir da consulta.

### Odontograma: 6,0
- **Problemas:** arcada cortada em 1440 px; no celular aparecem 8 dentes por arcada, sem pista de rolagem; a opção "Cárie" já vem marcada.
- **Pontos fortes:** faces clicáveis por tipo de condição, histórico preservado, nomes dos dentes para leitor de tela.
- **Solução:** a arcada se ajusta à largura disponível; no celular, aviso de rolagem lateral.

### Tratamentos e orçamentos: 7,0
- **Pontos fortes:** traz os dentes "a realizar" do odontograma, até 3 opções, aprovação gera as parcelas.
- **Problemas:** texto de apoio claro demais; plurais como "2 procedimento(s)"; sair do editor descarta preços digitados.

### Documentos: 7,0
- **Pontos fortes:** dados preenchidos, pré-visualização, lista do que falta, anulação com motivo.
- **Problemas:** "Emitido" não deixa claro que falta assinar; nada avisa que já existe um documento igual emitido hoje; tipo repetido sob o título ("Atestado / Atestado").
- **Solução:** rótulo "Aguardando assinatura" para os tipos assináveis, aviso de documento repetido no mesmo dia.

### Financeiro: 7,0
- **Pontos fortes:** conceitos separados, atraso em destaque, estorno preserva o registro.
- **Problemas:** na lista de contas, clicar no paciente filtra em vez de abrir (o esperado é ver a conta); não há caminho direto para receber; tabela no celular esconde valor e situação.

### Estoque: 7,0
- **Pontos fortes:** lote mais antigo sai primeiro, saldo nunca fica negativo, contagem ajusta.
- **Problemas:** tabela no celular, caixa "ativo" com área pequena.

### Exames e imagens: 6,5
- **Problemas:** exige escolher o paciente antes de ver qualquer coisa; link "arquivados" com 20 px.

### Prontuários (lista): 6,0
- **Problemas:** 114 textos com contraste reprovado, o pior da auditoria; três estados por linha em cinza claro, difíceis de varrer.

### Relatórios: 6,5
- **Pontos fortes:** CSV em cada bloco, inadimplência por faixa de atraso.
- **Problemas:** 4,6 telas em 1440 px; gráficos com marcação inválida para leitor de tela; tabelas roláveis sem acesso por teclado.

### Configurações: 6,0
- **Problemas:** Usuários e Procedimentos transbordam 268 px no celular; Usuários transborda 330 px em 1024 px, escondendo "Bloquear acesso"; dois campos de arquivo sem rótulo; na auditoria, "Abriu prontuário" não diz de quem.

### Login e primeiro acesso: 7,5
- **Pontos fortes:** simples, erro genérico seguro, bloqueio por tentativas.

### Fluxos simulados

| Fluxo | Passos hoje | Atritos | Melhoria |
|---|---|---|---|
| A. Novo paciente | 1 clique + formulário + salvar | 31 campos visíveis; sem máscara; depois de salvar só sugere anamnese | Essencial primeiro; próximos passos com "Agendar" |
| B. Primeiro atendimento | Agenda › consulta › Iniciar › Registrar evolução › Finalizar › voltar › Concluir (7) | Digita de novo o procedimento já escolhido na consulta; precisa voltar para concluir | Procedimento preenchido; próximo passo indicado depois de concluir |
| C. Novo tratamento | Odontograma › Tratamentos › Novo plano › trazer dentes › salvar › apresentar › aprovar (7) | Poucos; a ordem é clínica | Aviso ao sair do editor com valores não salvos |
| D. Documentação | Paciente › Documentos › tipo › revisar › emitir (5) | Mesmo texto repetido se emitir duas vezes sem perceber | Aviso de repetido, situação de assinatura explícita |
| E. Consulta | Horário livre › paciente › salvar (3) | Pela ficha do paciente são 2 abas até "Marcar consulta" | "Agendar" no cabeçalho do paciente |
| F. Financeiro | Contas a receber › conta › pagamento (4) | Clicar no nome filtra; forma de pagamento sempre vazia | Ação "Receber" na linha |

**Pontos de abandono prováveis:** cadastro longo no celular, anamnese com a barra cobrindo os campos, tabela de contas no celular.

---

## C. Lista priorizada

Complexidade: B (baixa), M (média), A (alta).

### P0: risco clínico ou de perda

| # | Onde | Problema | Impacto | Solução | Cx. |
|---|---|---|---|---|---|
| 1 | Anamnese, exame, evolução, cadastro, plano, documento | Sair descarta o texto sem aviso | Perda de informação de saúde | Aviso ao sair e indicador de alterações | M |
| 2 | Odontograma | Dentes 28 e 38 cortados em 1440 px | Dente não visto ou não registrado | Arcada ajustada à largura | M |

### P1: prejudica o uso diário

| # | Onde | Problema | Impacto | Solução | Cx. |
|---|---|---|---|---|---|
| 3 | Todas as telas | Cinza de apoio a 3,02:1 e azul a 3,47:1 | Leitura difícil, reprova WCAG 1.4.3 | Ajustar os tokens | B |
| 4 | Campos | Borda a cerca de 1,2:1 | Campo difícil de localizar (WCAG 1.4.11) | Token próprio de borda de campo | B |
| 5 | Celular, formulários clínicos | Barra de salvar cobre os campos | Preenchimento impraticável | Barra compacta no celular | B |
| 6 | Dashboard, prontuário, anamnese, procedimentos, usuários | Transbordo horizontal | Ações fora da tela | Colunas que encolhem | B |
| 7 | Dashboard | Excesso e falta de "agora/próximo" | Não orienta o dia | Reorganizar em torno de Hoje | M |
| 8 | Dashboard › cartão da semana | Parâmetro errado | Abre a visão errada | Corrigir e eliminar a repetição | B |
| 9 | Agenda › Semana | Canceladas espremem as ativas | Nome ilegível | Canceladas sem disputar espaço | M |
| 10 | Formulários | Erro não ligado ao campo; foco perdido | Erro difícil de achar | `aria-describedby` e foco no primeiro erro | M |
| 11 | Menu no celular | Esc não fecha, foco fica atrás, fundo rola | Teclado e leitor de tela presos | Diálogo de verdade | M |
| 12 | Ficha do paciente | Sem "Agendar" e "Registrar atendimento" | Passos extras em toda consulta | Ações no cabeçalho | B |
| 13 | Tabelas no celular | Valor e situação escondidos | Precisa rolar de lado | Linhas em cartão abaixo de 640 px | M |

### P2: qualidade e consistência

| # | Onde | Problema | Solução | Cx. |
|---|---|---|---|---|
| 14 | Todo o sistema | 22 tamanhos de letra soltos | Escala de 8 tamanhos em tokens | M |
| 15 | Salvamentos | Confirmação fora da vista | Aviso flutuante | M |
| 16 | Cadastro | 31 campos; sem máscara | Blocos complementares recolhidos, máscara, foco no nome | M |
| 17 | Consulta › evolução | Procedimento digitado de novo | Preencher a partir da consulta | B |
| 18 | Botões, Sim/Não, chips | Alvos de 16 a 32 px | Mínimo de 24 px, e 40 px no toque nas ações frequentes | B |
| 19 | Remover bloqueio, bloquear usuário | Sem confirmação | Diálogo de confirmação | M |
| 20 | Documentos | Assinatura pendente e repetidos pouco claros | Rótulo e aviso | M |
| 21 | Gráficos, tabelas roláveis, arquivos | Marcação inválida | Correções ARIA | B |
| 22 | Abas | Sem sinal de que há mais | Sombra nas bordas | B |
| 23 | Carregamento | Um esqueleto genérico para tudo | Esqueletos por tipo de tela | B |
| 24 | Auditoria | "Abriu prontuário" sem o nome | Mostrar o paciente | M |
| 25 | Textos | Plurais "(s)" | Plural correto | B |
| 26 | Contas a receber | Sem ação direta de receber | Botão "Receber" na linha | B |

### P3: evolução do produto

| # | Item | Observação | Cx. |
|---|---|---|---|
| 27 | Situação "Chegou / aguardando" | Muda o banco e a regra da agenda; precisa de decisão | M |
| 28 | Remarcar arrastando | O formulário já resolve | A |
| 29 | Endereço pelo CEP | Envia o CEP a um serviço externo; precisa de decisão | B |
| 30 | Rascunho automático da anamnese | Guardar no navegador exporia dado de saúde em computador compartilhado; o certo é rascunho no servidor, com mudança no banco | A |
| 31 | Assinatura na tela | Exige avaliação jurídica | A |

---

## D. Plano de melhorias

1. **Correções imediatas:** itens 1 a 6, 8 e 11.
2. **Melhorias estruturais:** itens 7, 9, 10, 12, 13, 16, 17, 19, 24 e 26.
3. **Melhorias visuais:** itens 14, 18, 22, 23 e 25.
4. **Melhorias avançadas:** itens 15, 20 e 21. Os itens 27 a 31 ficam para decisão.

**Regras da execução:** nenhuma mudança em banco, rotas, permissões, autenticação ou regras de negócio; nenhuma biblioteca nova. A cada etapa: tipos, lint, testes automatizados e navegação real em desktop e celular.

---

## E. Dez quick wins

1. Escurecer o cinza de apoio e o azul de texto (um arquivo, 50 telas).
2. Borda de campo visível.
3. Corrigir o link "Consultas na semana".
4. Tirar o botão primário duplicado do dashboard.
5. Barra de salvar compacta no celular.
6. "Agendar" e "Registrar atendimento" no cabeçalho do paciente.
7. Foco automático no nome e no primeiro erro.
8. Procedimento da consulta já preenchido na evolução.
9. Plurais corretos no lugar de "(s)".
10. Rótulo nos campos de envio de arquivo.

---

## F. Execução e resultado

Os 31 itens foram executados em 15/12/2026, em duas etapas: 1 a 26 e, depois de aprovados, 27 a 31 (P3). Nenhuma biblioteca foi adicionada e nenhuma permissão ou regra financeira mudou. A segunda etapa altera o banco só por acréscimo: uma situação de consulta, três campos e uma tabela.

### Antes e depois (itens 1 a 26)

| Medição | Antes | Depois |
|---|---:|---:|
| Contraste insuficiente: desktop claro / celular / desktop escuro (ocorrências em 50 rotas) | 1.492 / 994 / 915 | 0 / 0 / 0 |
| Rotas com transbordo horizontal na página, em 6 larguras | 6 | 0 |
| Marcação ARIA inválida (ocorrências por modo) | 36 | 0 |
| Alvos de toque pequenos (ocorrências, desktop claro) | 32 | 2 |
| Formulários testados que perdiam texto sem aviso | 3 de 3 | 0 de 3 |
| Campos visíveis ao abrir "Novo paciente" | 31 | 8 |
| Tamanhos de letra usados nas telas | 22 | 8 e uma exceção (siglas do odontograma) |

Os 2 alvos restantes são botões Sim/Não da anamnese que passam por baixo da barra de salvar durante a rolagem; rolando, ficam livres. O axe também aponta, em todas as telas, o nome acessível do logotipo, do sino e do avatar. É um falso positivo: o texto diferente são iniciais e contador decorativos, ocultos para leitores de tela.

### O que mudou

| Item | Resultado |
|---|---|
| 1 | Anamnese, exame, evolução, cadastro, opção de tratamento, documento e modelo avisam antes de sair por link, "voltar", recarregar ou sair do sistema |
| 2 | A arcada inteira cabe em 1440 px; no celular há indicação de que ela continua para o lado. A condição não vem mais pré-selecionada |
| 3, 4, 14 | Cores de texto, borda de campo e 8 tamanhos de letra viraram tokens únicos |
| 5 | Barra de salvar compacta no celular |
| 6, 13 | Transbordos corrigidos; listas viram cartões abaixo de 640 px |
| 7, 8 | O dashboard abre com quem está em atendimento ou é o próximo, o que precisa de atenção e o financeiro. Indicadores e gráficos ficam em "Como vai o consultório", recolhido |
| 9 | Canceladas e faltas não espremem mais as consultas ativas da semana; uma nota diz quantas foram omitidas |
| 10, 15 | Erro ligado ao campo, com foco nele; sucesso em aviso flutuante |
| 11 | O menu do celular prende o foco, fecha com Esc e devolve o foco ao botão |
| 12, 17 | "Agendar" e "Registrar atendimento" em todas as abas do paciente; a evolução já abre com o procedimento da consulta |
| 16 | Máscara de CPF, telefone e CEP; blocos complementares recolhidos |
| 18, 21, 22, 25 | Alvos maiores no toque, ARIA corrigido, abas com sombra de continuidade, plurais corretos |
| 19 | Confirmação para remover bloqueio, bloquear usuário, descartar rascunho e excluir modelo |
| 20 | "Aguardando assinatura" e aviso de documento do mesmo tipo já emitido no dia |
| 23, 24, 26 | Carregamento por tipo de tela; paciente identificado na auditoria; botão "Receber" na lista |

### Problemas achados durante a execução

- O aviso de saída não funcionava no "voltar" do navegador, porque o roteador do Next trocava a página antes. Corrigido e testado.
- O aviso de sucesso aparecia duas vezes ao lançar despesa. Corrigido.
- No tablet, o botão "Receber" ficava fora da área visível. Corrigido; entre 640 e 1280 px a lista mostra o saldo e omite o valor original.
- Em notebooks com 768 px de altura, o menu escondia os dois últimos itens. Os itens ficaram mais baixos nessa altura.

### Como foi verificado

| Verificação | Resultado |
|---|---|
| Tipos, lint e testes automatizados | Sem erros; 25 de 25 testes |
| Roteiro de perda de dados, foco, máscaras, menu e confirmações | 45 de 45, na versão de produção |
| Cadastro, anamnese, odontograma, evolução, documentos, agenda, tratamentos, financeiro, estoque, exames, relatórios e permissões | Fluxos refeitos em banco vazio, com os ajustes de roteiro que a nova interface exigiu. Financeiro repetido na versão de produção, 13 de 13 |
| 50 rotas em 6 larguras, com axe em 3 modos | Repetido na versão de produção |

**Não verificado na primeira etapa:** leitor de tela real, aparelho físico e uso por dentistas. Dois passos de roteiros antigos não rodaram até o fim: o alerta de estoque no sino (seletor desatualizado) e o selo "Em dia" do backup (o backup automático estava desligado no ambiente de teste).

### Nova avaliação

| Categoria | Peso | Antes | Depois | O que ainda segura a nota |
|---|---:|---:|---:|---|
| Consistência visual | 15% | 7,0 | 8,5 | Algumas ações pequenas ainda têm estilo próprio |
| Usabilidade | 20% | 6,0 | 7,5 | Falta teste com dentistas |
| Hierarquia visual | 10% | 5,5 | 8,0 | Linha do tempo do paciente é longa e sem filtro |
| Navegação | 10% | 6,5 | 7,5 | As 12 abas do paciente continuam a rolar em 1440 px |
| Formulários e interações | 10% | 5,0 | 8,0 | Na época, sem rascunho automático (item 30) |
| Responsividade | 10% | 5,5 | 8,5 | Listas longas ficam extensas no celular; não testado em aparelho |
| Acessibilidade | 10% | 4,5 | 8,0 | Sem teste com leitor de tela |
| Experiência odontológica | 10% | 6,5 | 7,5 | Na época, sem "Chegou" (27) nem assinatura na tela (31) |
| Microinterações | 5% | 5,5 | 8,0 | Na época, remarcar dependia do formulário (28) |

Conta: 1,275 + 1,50 + 0,80 + 0,75 + 0,80 + 0,85 + 0,80 + 0,75 + 0,40 = **7,925**, ou **7,9 / 10 (Bom)**.

A avaliação "depois" foi feita por quem executou as mudanças. As medições podem ser repetidas; as notas merecem confirmação com usuários reais.

As notas são da primeira etapa e não foram refeitas depois dos itens 27 a 31. A segunda etapa atende ao que faltava em formulários (30), experiência odontológica (27 e 31) e microinterações (28).

### Segunda etapa: itens 27 a 31

| Item | Como funciona |
|---|---|
| 27. Chegou / aguardando | Botão "Chegou" no dashboard e na consulta, com a hora de chegada. Quem espera aparece primeiro e pode ir direto para "Iniciar atendimento". Dá para desfazer. Remarcar para outro dia volta a consulta para "Agendada" |
| 28. Remarcar arrastando | Com mouse, no dia ou na semana, em passos de 15 min. Sempre pede confirmação e segue as regras do formulário: conflito, bloqueio e expediente. No toque e no teclado, o caminho continua sendo "Remarcar / editar" |
| 29. Endereço pelo CEP | No cadastro do paciente e nos locais de atendimento. Preenche o que está vazio e só troca o que foi escrito à mão se a pessoa pedir. Se a consulta falhar, o preenchimento manual continua livre |
| 30. Rascunho automático | Anamnese, inquérito, exame clínico e evolução são guardados no servidor a cada pausa na digitação e ao sair da tela. Voltam sozinhos na próxima abertura. Se a ficha foi salva depois do rascunho, o sistema pergunta qual usar |
| 31. Assinatura na tela | Contrato e termos com assinatura do paciente. Tela cheia, com o documento, a declaração e o quadro de assinatura. O PDF emitido não muda; uma folha de assinatura é gerada à parte, ligada a ele pelo SHA-256 |

**Privacidade e limites**

- O rascunho só aparece para quem o escreveu, não vale como registro clínico e é apagado ao salvar ou descartar. Não fica no navegador.
- O CEP é consultado pelo servidor no ViaCEP, um serviço externo que recebe apenas o número do CEP.
- A assinatura na tela é eletrônica simples, sem certificado ICP-Brasil. Ficam registrados nome, data, hora, endereço IP e navegador. **Antes de adotá-la em contratos e termos, convém confirmar com um advogado ou com o CRO se ela atende ao caso.** O registro de assinatura em papel continua disponível.
- Atestado, receituário e declaração não oferecem assinatura na tela, porque não levam assinatura do paciente.

**Como foi verificado**

| Verificação | Resultado |
|---|---|
| Tipos, lint e testes automatizados | Sem erros; 30 de 30 testes |
| Roteiro dos cinco itens, inclusive conflito de horário, queda de rede, duas versões da ficha e acesso negado | 63 de 63, na versão de produção |
| Roteiro de perda de dados da primeira etapa | 45 de 45, na versão de produção |
| Fluxos principais refeitos em banco vazio | Sem erro do sistema. Os dois passos que não tinham rodado na primeira etapa (alerta de estoque no sino e selo "Em dia" do backup) agora passam |
| 50 rotas em 6 larguras e axe em 3 modos; estados novos em claro, escuro e 390 px | Nenhum transbordo e nenhuma falha de contraste. Continuam os 2 alvos e o falso positivo descritos acima |
| Toque simulado: assinar com o dedo e rolar a agenda sem arrastar consulta | Funciona |

**Não verificado:** tablet ou celular físico, caneta, leitor de tela real e a validade jurídica da assinatura.
