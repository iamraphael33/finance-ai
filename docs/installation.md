# Instalação local

## 1. Preparar

Use uma pasta dedicada e Docker Compose. Copie .env.example para .env e preencha POSTGRES_PASSWORD, N8N_ENCRYPTION_KEY, DASH_PASSWORD e REVIEW_KEY com quatro segredos diferentes. Não use o mesmo valor no painel e no webhook. Deixe o Telegram vazio se for usar só a pasta. Crie entrada/processados. O extrator **move arquivos** para subpastas e remove a cópia de entrada após sucesso. Use somente cópias descartáveis de teste. O usuário node do painel precisa de leitura em processados.

```sh
docker compose config --quiet
docker compose up -d --build
docker compose exec ollama ollama pull qwen2.5:7b
docker compose ps
```

O banco vazio executa os dois scripts em ordem e inclui uma despesa fictícia. Se já existir a tabela fila, pare os fluxos antigos e o extrator, espere as execuções terminarem e faça backup antes da migração. Em Bash com o serviço postgres em execução, use os comandos abaixo. Não versione o backup. Registros antigos em revisão precisam de conferência manual, pois podem refletir regras anteriores.

```sh
docker compose exec -T postgres pg_dump -U finance finance > ../finance-backup.sql &&
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U finance -d finance < database/02.sql
```

## 2. Conectar o n8n

Abra http://localhost:5683. Importe os cinco JSON da pasta workflows. Configure os nós PostgreSQL com host postgres, porta 5432, base e usuário finance e a senha do ambiente. A pilha é de laboratório, com uma conta de banco compartilhada. Antes de produção separe usuários e conceda apenas os privilégios necessários, inclusive EXECUTE em decidir para o fluxo de revisão.

1. Salve 05-error-handler e selecione-o como Error Workflow nos outros quatro. Ele grava metadados de falhas não tratadas. Se o banco cair, use os logs.
2. Em 03-human-approval configure Header Auth com nome X-Review-Key e valor igual a REVIEW_KEY. Publique o webhook POST finance-decisao. O painel chama a URL de produção pela rede interna.
3. Execute 02-ai-processing manualmente com a linha demo. Confira a URL interna http://ollama:11434/api/chat e o suporte ao esquema JSON. A reserva seleciona até cinco itens por execução a cada cinco minutos. A validação exige concordância com o valor extraído. Categorias ativas vêm da tabela categorias.
4. Publique 01-ingestion para liberar as extrações recebidas e 04-recovery para tratar reservas expiradas. Publique 02 após a conferência. O worker já processa arquivos enquanto o Compose estiver ativo.
5. Abra http://127.0.0.1:4183 com usuário raphael e DASH_PASSWORD. O modo conectado grava decisões no banco. Aprovar original ignora edições de formulário. Salvar correção exige valor positivo com vírgula e duas casas sem milhares e categoria ativa. Rejeitar não adiciona saldo. A decisão é final nesta versão. Se houver timeout, atualize antes de repetir.

## 3. Entradas e limites

Copie para entrada arquivos completos de até 10 MB. Aceita JPG, JPEG, PNG, PDF, MP3, WAV, M4A e OGG. PDF usa texto nativo e OCR nas páginas sem texto. Mais de cinco páginas ou 4.000 caracteres forçam revisão. O áudio aceita até 180 segundos, baixa o modelo no primeiro uso e normaliza algumas frases simples em português com números até 99. Frases complexas podem exigir transcrição manual.

Opcionalmente configure um bot exclusivo de testes, sem webhook concorrente, com TELEGRAM_TOKEN e TELEGRAM_USER (ID numérico do remetente autorizado) e recrie o extrator. Use conversa privada com arquivos sintéticos. Esse caminho passa pelo serviço externo Telegram. A pasta local dispensa o bot.

O hash detecta bytes idênticos. Coincidência de valor com data e estabelecimento ou documento e CNPJ pode sinalizar duplicidade. Metadados ausentes, propostas simultâneas ou formatos diferentes podem escapar. A revisão humana continua necessária.

## 4. Operação e privacidade

- Com falha HTTP, a fila aguarda cinco minutos. A terceira falha vai para erro. Se a execução parar, a reserva de 15 minutos expira e 04 recupera a linha. O contador de versão bloqueia gravações tardias.
- Para uma falha da IA já corrigida, pare o processamento e execute no banco apenas para o ID investigado `UPDATE fila SET estado='pendente',tentativas=0,reserva=NULL,fim=NULL,versao=versao+1 WHERE estado='erro' AND origem<>'arquivo' AND id='ID_CONFIRMADO';`.
- Arquivo ilegível após três leituras vai para rejeitados. Corrija o arquivo e reenvie com bytes diferentes. Extensões inválidas e arquivos grandes ficam em rejeitados sem registro financeiro. Arquivos idênticos seguem para duplicados.
- Confira `docker compose logs --tail 60 extrator n8n painel ollama`. Em caso de erro 401, confira senhas e cabeçalhos. Se o saldo divergir, limpe filtros e compare confirmado com a proposta na view painel. O mês usa recebimento UTC.
- O painel carrega a fila inteira, adequado para bases pequenas. As credenciais locais, arquivos e dados persistem. Restrinja a pasta, remova cópias e exportações ao encerrar o laboratório e defina retenção antes de receber dados reais. Não exponha as portas à internet. Não há gestão multiusuário. Pare com `docker compose stop`.
