# Auditoria mobile do OdontoFlow

Diagnóstico (Fase 1) em 15/12/2026. O resultado da Fase 2 está na seção 7.

## Resumo

O sistema **funciona** no celular, mas ainda é a versão de computador reorganizada em uma coluna. Quase nada transborda, os campos têm bom tamanho e as telas abrem rápido. O que falta é desenho próprio: a navegação fica escondida, as telas são longas e tarefas clínicas exigem rolagem demais.

Dois problemas vêm antes do visual:

1. **Salvar sem internet apaga o que foi digitado**, e a tela afirma "Nenhum dado foi perdido".
2. **O celular não consegue entrar no sistema** pela rede do consultório, porque o login exige HTTPS.

**Nota atual da experiência mobile: 5,5 de 10** (detalhe na seção 6).

## 1. Como foi medido

- 50 telas, em emulação de toque, nas 13 larguras pedidas (320 a 1920 px), na versão de produção com banco de teste.
- Tarefas simuladas com teclado aberto (altura útil de 430 px), aparelho deitado e sem conexão.
- Leitura do código: rotas, componentes, CSS, pontos de quebra e formulários.

**Limite:** é um navegador simulado. Nada foi testado em iPhone ou Android físico. As afirmações sobre exibição de PDF e área segura vêm do comportamento conhecido dessas plataformas, não de teste.

### Estrutura encontrada

- 50 páginas e 12 módulos, com componentes compartilhados (`ui`, `form`, `dialog`, `tabs`, `save-bar`, `app-shell`). Boa parte das correções vale para todas as telas.
- Pontos de quebra em uso: 640 px, 1024 px e 1280 px. O de 768 px quase não é usado: não há desenho próprio para o tablet em pé.
- Não há menu inferior, painel inferior, botão flutuante, filtro recolhível, manifesto, ícone de instalação nem aviso de conexão.

## 2. Medições

| Medição | Resultado | Avaliação |
|---|---|---|
| Transbordo horizontal a partir de 375 px | 0 de 50 telas | Bom |
| Transbordo em 360 px | 1 tela (Documentos, 12 px) | Corrigir |
| Transbordo em 320 px | 7 telas (10 a 51 px) | Corrigir |
| Alvos de toque menores que 44 px, em 390 px | 726 de 1.741 (42%); a grade da semana sozinha responde por 123 | Ruim |
| Campos com letra menor que 16 px (o iPhone amplia a tela ao focar) | Busca global em todas as telas, mais buscas e filtros de 12 telas | Corrigir |
| Telas com mais de 4 alturas de celular | 11 de 50; a maior tem 9,8 | Ruim |
| Início do conteúdo na ficha do paciente | 499 px de 844: 59% da primeira tela é cabeçalho | Ruim |
| Pacientes visíveis por tela | 4,3, e o primeiro só aparece a 492 px do topo | Ruim |
| Cobranças visíveis por tela | 3,3 | Ruim |
| Área útil com teclado aberto | 284 px de 430, entre cabeçalho e barra de salvar | Regular |
| Conteúdo principal visível em 4G lento com processador 4x mais lento | 0,9 a 1,3 s em 7 telas, com servidor local | Bom |
| Peso por tela no primeiro acesso | 210 a 290 KB, sendo 165 a 182 KB de código | Bom |

## 3. Problemas

### P0: perda de dados e bloqueio de uso

| # | Problema | Evidência | Correção proposta |
|---|---|---|---|
| 1 | **Salvar sem conexão apaga o formulário.** A tela é trocada por "Algo deu errado… Nenhum dado foi perdido" e, em "Tentar de novo", o campo volta vazio | Reproduzido em novo paciente, evolução e anamnese. Vale também para o computador. O rascunho automático só protege o que já tinha chegado ao servidor | Detectar a falha antes de trocar a tela, manter o formulário, avisar "Não foi salvo" e permitir reenviar. Corrigir o texto da tela de erro |
| 2 | **O celular não entra pela rede do consultório.** O cookie de sessão só vale em HTTPS ou `localhost` | Pelo IP da rede, o login aceita a senha e devolve à tela de entrada, sem explicação | Publicar com HTTPS. Não recomendo afrouxar o cookie: dados de saúde trafegariam abertos no Wi-Fi |
| 3 | Nenhum aviso de falta de conexão | Com a rede desligada, nada muda na tela | Faixa fixa "Sem conexão. Nada será salvo até ela voltar" |

### P1: rotina clínica

| # | Problema | Evidência | Correção proposta |
|---|---|---|---|
| 4 | Os 12 módulos ficam atrás de um botão de menu | Trocar de módulo exige 2 toques e alcançar o topo da tela | Menu inferior: Início, Agenda, Pacientes, Documentos e Mais, respeitando a área segura |
| 5 | Anamnese em página única | 7,4 telas e 104 elementos de toque | Etapas com progresso, rascunho mantido entre elas e revisão final |
| 6 | Odontograma pequeno e com o registro longe | Dente com 35 px de largura; 1.341 px (1,6 tela) entre o dente e o botão "Registrar"; faces só por botões de letra | Dentes maiores por quadrante ou arcada, painel inferior ao tocar, com o dente ampliado e faces tocáveis |
| 7 | Cabeçalho do paciente repetido em todas as abas | 499 px antes do conteúdo; 12 abas em barra que rola 1.102 px | Cabeçalho compacto com alergia sempre visível; seções mais usadas à vista e o resto em "Mais seções" |
| 8 | Agenda em grade de computador | Nomes cortados quando há duas consultas no mesmo horário; a semana rola de lado (428 px); o mês mostra "10…" | Dia em lista cronológica com horários livres; semana por faixa de dias; mês só com marcadores |
| 9 | Consulta abre em outra página | Perde o lugar na agenda | Painel inferior com dados, telefone, observações e ações |
| 10 | Lista de pacientes ocupa 4 linhas de rótulo por pessoa | Sem ordenação; faltam último atendimento e situação do tratamento | Cartão de duas linhas com ligar/WhatsApp, filtros e ordenação em painel inferior |

### P2: operação

| # | Problema | Correção proposta |
|---|---|---|
| 11 | PDF embutido na página: o Android costuma não exibir e o iPhone tende a mostrar só a primeira página | No celular, resumo do documento com "Abrir" e "Compartilhar" |
| 12 | Não há compartilhamento nativo; é preciso baixar e anexar à mão | "Compartilhar PDF" com o recurso do aparelho (exige HTTPS), mantendo "Baixar" como alternativa |
| 13 | Emissão de documento sem noção de etapa | Fluxo paciente, tipo, dados, prévia, emissão e compartilhamento. O PDF continua A4 |
| 14 | Financeiro: 4 cartões em coluna e dois gráficos antes das movimentações | Recebido e pendente no topo, próximos vencimentos, últimas movimentações e gráficos recolhidos |
| 15 | Cada cobrança ocupa 6 linhas; receber leva a uma página com outro formulário abaixo | Linha compacta e painel "Receber" com valor, data e forma de pagamento |
| 16 | Dashboard sem horários livres; atalhos em botões soltos | Horários livres do dia, ordem de prioridade e um botão de ação rápida |
| 17 | Filtros ocupam até 3 linhas antes da lista (pacientes, cobranças, documentos, auditoria) | Busca visível e filtros em painel inferior, com contador |
| 18 | Relatórios: 7,4 telas e 6 tabelas que rolam 284 px de lado | Listas com os números principais; tabela completa sob demanda |
| 19 | Links de nome com 18 a 21 px de altura, muitos por tela | A linha inteira vira área de toque |
| 20 | Botões de edição com 28 px (procedimentos, correção de evolução) | 44 px |

### P3: acabamento, instalação e tablet

| # | Problema | Correção proposta |
|---|---|---|
| 21 | Não é instalável: sem manifesto nem ícones | Manifesto, ícones, tema, abertura em tela cheia |
| 22 | Sem cache controlado | Guardar só arquivos estáticos e uma página "sem conexão". **Nunca** prontuário, documento, resposta da API ou página com dados |
| 23 | Tablet em pé (600 a 1023 px) não tem desenho próprio | Duas colunas em listas e formulários |
| 24 | Deitado, sobram 244 de 390 px para o formulário | Cabeçalho mais baixo e barra de salvar não fixa quando a altura é pequena |
| 25 | Texto de apoio longo em toda abertura de tela ("Faturamento é o que foi cobrado…") | Ocultar no celular ou mover para ajuda |
| 26 | Transbordos em 320 e 360 px e letra menor que 16 px nas buscas | Corrigir nos componentes |

### O que já está bom e será preservado

Teclados numérico, de telefone e de e-mail; máscaras; zoom liberado; contraste; redução de movimento; foco em diálogos; carregamento por esqueleto; aviso de alterações; rascunho automático; assinatura com o dedo; dashboard que abre com o próximo paciente.

## 4. Plano por fases

| Fase | Conteúdo | Itens |
|---|---|---|
| 2. Estrutura | Falha de conexão, aviso de rede, menu inferior e "Mais", cabeçalho compacto, painel inferior, filtros, alvos de toque | 1, 3, 4, 17, 19, 20, 24, 25, 26 |
| 3. Módulos principais | Dashboard, pacientes, ficha, anamnese em etapas, odontograma, agenda | 5 a 10, 16 |
| 4. Operações | Documentos, compartilhamento, financeiro, tratamentos, relatórios, tablet | 11 a 15, 18, 23 |
| 5. Instalação e desempenho | Manifesto, ícones, cache só de estáticos | 21, 22 |
| 6. Validação | Os 13 cenários pedidos, 13 larguras, acessibilidade e regressão no computador | Todos |

Cada fase termina testada e publicada antes da seguinte. O desenho do computador fica como está, salvo a correção do item 1. Não prevejo mudança no banco, nas permissões ou nas regras de negócio, nem biblioteca nova.

## 5. Decisões

**Precisa de você**

- **Endereço HTTPS (item 2).** Sem ele, dá para construir e testar tudo aqui, mas não usar no celular de verdade, instalar o aplicativo nem compartilhar PDF. O caminho usual é um domínio com servidor hospedado ou um túnel seguro até este computador; nos dois casos dados de pacientes passam por terceiros, o que pede avaliação de LGPD.

**Vou adotar, salvo orientação contrária**

- **Anamnese em etapas sem misturar registros.** As etapas pedidas abrangem dois formulários que hoje têm versões separadas: anamnese e inquérito odontológico. A dentista verá um percurso único, mas cada um continua gravado à parte, preservando o histórico e o modelo do PDF.
- **Identificação só para conferência**, com atalho para o cadastro, evitando dois lugares para o mesmo dado.
- **Sem preenchimento clínico sem internet.** O sistema avisa e mantém o texto na tela, mas só diz "salvo" quando o servidor confirmar.

## 6. Nota atual

| Critério | Peso | Nota |
|---|---:|---:|
| Navegação | 15% | 4,5 |
| Rotina clínica (anamnese, evolução, odontograma) | 25% | 5,0 |
| Agenda e pacientes | 15% | 5,5 |
| Documentos e financeiro | 15% | 5,5 |
| Formulários e toque | 10% | 7,0 |
| Confiabilidade em rede móvel | 10% | 3,0 |
| Acessibilidade e desempenho | 10% | 9,0 |

Conta: 0,675 + 1,25 + 0,825 + 0,825 + 0,70 + 0,30 + 0,90 = 5,475, ou **5,5**, sem contar a impossibilidade de entrar pelo celular hoje.

## 7. Fase 2 (estrutura): concluída em 15/12/2026

As seções 1 a 6 descrevem o sistema antes desta fase.

### O que mudou

| Item | Entrega |
|---|---|
| 1 | Se o servidor não confirma, o formulário fica como estava e explica o que aconteceu. Vale para todos os formulários com campos, o odontograma e o arrastar da agenda. Nos botões simples (desativar, descartar) o envio é segurado quando não há conexão |
| 1 (novo) | **Sessão vencida também apagava o texto.** Depois de 2 horas sem uso, salvar levava ao login e perdia tudo. Agora o formulário avisa, oferece entrar em outra aba e aceita o reenvio |
| 3 | Faixa "Sem conexão com o servidor" com verificação a cada 5 segundos. Enquanto ela está na tela, envios e trocas de tela são segurados. Há aviso próprio para conexão lenta |
| 4 | Menu inferior (Início, Agenda, Pacientes, Documentos, Mais) abaixo de 1024 px. "Mais" reúne os outros 8 módulos e o tema. Botão "+" cria consulta, atendimento, documento ou paciente e, dentro de uma ficha, já abre para aquele paciente |
| 17 | Filtros em painel inferior no celular, com o filtro em vigor escrito acima da lista e "Limpar" |
| 19, 20 | O cartão inteiro abre o registro; botões pequenos passaram a 44 px |
| 24 | Com o aparelho deitado, só o menu fica preso |
| 25 | Textos de explicação somem no celular; dados continuam |
| 26 | Nenhum transbordo e nenhum campo com letra menor que 16 px |
| Cabeçalhos | Cabeçalho geral, título e ficha do paciente mais baixos, com alergia sempre visível. Diálogos sobem da borda de baixo |

O aviso de conexão pergunta ao servidor, em vez de confiar no que o navegador informa: no computador do consultório o sistema funciona mesmo sem internet.

### Medições, em 390 px

| Medição | Antes | Depois |
|---|---:|---:|
| Transbordo horizontal, em 13 larguras | 7 telas | 0 |
| Campos com letra menor que 16 px | 63 | 0 |
| Alvos menores que 44 px | 726 de 1.741 | 196 de 1.949 |
| Início do conteúdo na ficha do paciente | 499 px | 292 px |
| Primeiro paciente da lista | 492 px | 249 px |
| Altura livre com o aparelho deitado | 244 px | 346 px |
| Conteúdo principal visível em 4G lento | 0,9 a 1,3 s | 0,9 a 1,3 s |

Dos 196 alvos restantes, quase todos estão na grade da agenda, no odontograma e no calendário do início, que serão redesenhados na Fase 3. A contagem considera a área de toque real: quando o cartão inteiro abre o registro, vale o cartão.

### Testes, na versão final com banco de teste

- Falha ao salvar: 30 verificações (rede cortada, resposta perdida no caminho, erro do servidor, lentidão, volta da conexão), com gravação conferida no banco.
- Sessão vencida: cadastro e evolução mantidos e salvos depois de entrar de novo.
- Menu, painéis, filtros, busca e aparelho deitado: 47 verificações.
- Regressão: 63 verificações das funções recentes, 45 da proteção ao sair e os 9 roteiros dos módulos. O único passo que falhou espera um backup que não existe no ambiente de teste.
- Acessibilidade automática (WCAG 2.2 AA) em 50 telas no tema claro e 50 no escuro, mais os painéis abertos: só o aviso já conhecido do contador do sino.

**Não testado:** iPhone e Android físicos, leitor de tela real.

### Limites que permanecem

- Quando a resposta se perde no caminho, o sistema não tem como saber se gravou. Ele diz isso e pede para conferir na lista antes de repetir.
- Se a rede cai no exato momento de trocar de tela, antes de a faixa aparecer, o navegador pode mostrar a própria página de erro. A Fase 5 trata disso.
- O item 2 (endereço HTTPS) continua dependendo de decisão.
