# OdontoFlow

Gestão de consultório odontológico: agenda, pacientes, prontuário, odontograma, tratamentos, documentos em PDF, financeiro, estoque, exames, relacionamento e relatórios.

## Instalar

Precisa de Node.js 20.19+ e Docker.

```bash
cp .env.example .env       # revise os valores
npm install
docker compose up -d       # PostgreSQL em localhost:5452
npm run migrate            # cria as tabelas
npm run build
npm start                  # http://localhost:3040
```

No primeiro acesso o sistema pede os dados da responsável e cria a conta. Depois disso, a tela de criação não abre mais. Novos usuários são criados em Configurações › Usuários.

| Comando | Para quê |
|---|---|
| `npm run dev` | desenvolvimento, com recarga automática |
| `npm test` | testes das regras (CPF, parcelas, saldo, estoque, rateio, segurança) |
| `npm run typecheck` / `npm run lint` | tipos e estilo do código |
| `npm run migrate` | aplica as migrations pendentes |
| `npm run backup` | backup agora |
| `npm run restaurar -- <arquivo> [banco]` | restaura em um banco novo |

## Backup e restauração

Cada backup é um arquivo único com o banco e os arquivos dos pacientes. Com `BACKUP_AUTO="1"`, o sistema faz um por dia **enquanto estiver no ar**. A situação do último aparece em Configurações › Senha e segurança, com aviso após 3 dias sem backup.

- Defina `BACKUP_PASSPHRASE`: sem ela, o arquivo tem dados de saúde sem criptografia. Guarde a senha fora do computador; sem ela, não há como abrir o backup.
- Um backup no mesmo disco não protege contra perda ou roubo do computador. Aponte `BACKUP_DIR` para outro disco ou copie os arquivos para fora.
- `BACKUP_KEEP` define quantos ficam guardados. Ele só vale para backups: o sistema não apaga prontuários nem documentos por tempo.

Para restaurar:

```bash
npm run restaurar -- backups/odontoflow-AAAAMMDD-HHMMSS.tar.gz.enc odontoflow_recuperado
```

A restauração cria um banco e uma pasta `storage_<banco>` novos e não toca nos dados em uso. Para adotar a cópia, troque no `.env` o nome do banco em `DATABASE_URL` e o `STORAGE_DIR`, e reinicie. Faça um teste de restauração de tempos em tempos.

## Publicar

### Railway

O `Dockerfile` traz tudo o que o sistema precisa, inclusive as ferramentas do backup. O projeto tem dois serviços, o sistema e o PostgreSQL, e um disco (volume) em `/data`. As migrations pendentes entram sozinhas a cada publicação.

| Variável | Valor |
|---|---|
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (rede interna) |
| `STORAGE_DIR` / `BACKUP_DIR` | `/data/storage` / `/data/backups` |
| `BACKUP_AUTO` / `BACKUP_KEEP` | `1` / `30` |
| `BACKUP_DOCKER_CONTAINER` | vazio |
| `BACKUP_PASSPHRASE` | senha dos backups; guarde uma cópia fora do Railway |
| `SETUP_CODE` | código do primeiro acesso: `/primeiro-acesso?codigo=...` |
| `PLATFORM_ADMINS` | e-mails que geram convites para novos consultórios (Configurações › Convites) |
| `PLATFORM_LEGAL_NAME` / `SUPPORT_EMAIL` | quem presta o serviço e o contato, mostrados em `/termos` e `/privacidade` |
| `PORT` | `8080` |

- Use uma réplica só: o disco não é compartilhado.
- Consultórios novos entram só por convite (`/cadastro?convite=...`), que vale 7 dias e abre um consultório. Cada um tem pacientes, agenda e financeiro separados.
- O backup fica no mesmo serviço. Baixe cópias com `railway volume files -v odontoflow-volume download /backups/<arquivo> <destino>`.

### Servidor próprio

1. Use um servidor com disco persistente (VPS ou computador do consultório). Hospedagem sem disco, como a Vercel, perderia os arquivos: exigiria trocar `src/server/storage.ts` por um bucket **privado**.
2. Troque `POSTGRES_PASSWORD` antes de subir o banco pela primeira vez.
3. Coloque um proxy com HTTPS na frente (Caddy ou Nginx), repassando `Host`, `X-Forwarded-Proto` e `X-Forwarded-For`, com limite de envio de 32 MB ou mais. O cookie de sessão só funciona com HTTPS; a exceção é `localhost`.
4. Não exponha as portas 3040 e 5452 à internet.
5. Mantenha `npm start` sob um gerenciador de processos (systemd, PM2 ou serviço do Windows).

## Como está organizado

```
prisma/             esquema e migrations
scripts/            backup e restauração
src/app/(app)/      telas (uma pasta por módulo)
src/app/api/        arquivos, prévia de PDF, CSV, WhatsApp e busca
src/server/         acesso ao banco, sessão, auditoria, PDF
src/server/actions/ gravações (Server Actions)
src/lib/            regras puras, cobertas por tests/
```

- **Várias clínicas:** todas as tabelas principais têm `clinicId` e toda consulta filtra por ele. Falta, para um SaaS, o cadastro público de novas clínicas.
- **Permissões:** `src/lib/permissions.ts`, conferidas no servidor em cada página, ação e rota.
- **Auditoria:** toda gravação passa por `audit()`; consulta em Configurações › Auditoria.
- **Prontuário:** evolução finalizada não é editada nem apagada. Correções são registros novos ligados ao original, e o conteúdo tem código SHA-256.

### Números do financeiro

- **Faturamento:** cobranças com vencimento no período, já com desconto, sem as canceladas.
- **Recebido:** pagamentos que entraram no período, sem os estornados.
- **Lucro operacional estimado:** recebido menos despesas pagas. Não substitui a contabilidade.
- **Receitas por procedimento:** pagamentos de planos são rateados pelo preço de cada procedimento.

### Serviço externo

O endereço pelo CEP é consultado pelo servidor no ViaCEP, que recebe só o número do CEP. Sem internet, o endereço é preenchido à mão.

## O que ainda não existe

- **WhatsApp Business API:** não integrada. O sistema prepara o texto e abre o WhatsApp; quem envia é a profissional. O ponto de extensão é `src/server/messages.ts`.
- **Inteligência artificial:** não há nenhuma. Se vier a existir, deve ler os dados pelo servidor com as mesmas permissões, gravar só rascunhos (`Evolution` com situação `DRAFT`), exigir revisão da profissional e nunca diagnosticar, prescrever ou definir tratamento.
- **Assinatura digital ICP-Brasil:** não integrada. O sistema registra a assinatura no papel ou colhe uma assinatura eletrônica simples na tela, com uma folha ligada ao PDF pelo SHA-256. Confirme com um advogado ou com o CRO se ela atende antes de usá-la em contratos e termos.

## Créditos

Interface baseada no estilo de [Matheus Mongarde](https://github.com/matheusmongarde/zapflow) (ZapFlow OS, licença MIT), com paleta própria.
