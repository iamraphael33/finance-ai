# LedgerFlow

**Triagem de comprovantes com revisão humana**  
n8n · PostgreSQL · Python · Tesseract · faster-whisper · Ollama · React

Um cupom pode trazer subtotal, desconto, total e troco. O LedgerFlow verifica a proposta do modelo contra o texto extraído e separa os casos ambíguos. Só uma decisão humana coloca a despesa no saldo aprovado.

[Vídeo de 36 segundos](assets/demo.mp4) · [Instalação e operação](docs/installation.md) · [Testes e métricas](docs/tests.md)

![LedgerFlow na versão anterior com dados fictícios e painel de conferência](assets/painel.png)

O vídeo e a captura usam o nome anterior, Finance AI. Mantivemos o endereço do repositório e os nomes internos para preservar instalações existentes.

## Experimente com dados fictícios

Com Node.js 24 e npm, execute na raiz do repositório.

```sh
cd dashboard
npm ci
npm run build
node server.cjs --demo
```

Abra http://127.0.0.1:4183. Aprove o mercado, corrija a padaria para 12,50 e rejeite a duplicata. O total passa de R$ 252,40 para R$ 307,80. A demo usa oito registros na memória do navegador e reinicia ao recarregar. O vídeo mostra essa simulação.

## Arquitetura

```mermaid
flowchart TD
 A[Arquivos locais ou Telegram] --> B[Python • OCR, PDF e áudio]
 B --> C[(PostgreSQL)]
 C --> D[01 • Entrada]
 D --> E[02 • Reserva, Ollama e validação]
 E --> F[Conferência no React]
 F --> G[03 • Decisão]
 G --> H[(Aprovações e rejeições)]
 H --> I[Totais, CSV e Excel]
 C --> J[04 • Recuperar reservas vencidas]
 J --> C
 K[Falhas de execução] --> L[05 • Registrar incidentes]
```

O painel conectado permite comparar a fonte e o texto, conferir possíveis duplicatas, filtrar por estado, categoria e mês e consultar as decisões. Correções preservam a proposta original. Não há integração bancária ou pagamentos.

## Estado de validação

Protótipo local para um operador. A suíte cobre 100 entradas sintéticas de texto e casos adicionais, consultas PostgreSQL em PGlite, demonstração React, um PDF e uma imagem sintética com OCR em português. Os testes de texto simulam a resposta da IA. A execução completa da pilha, a precisão do modelo, o áudio real e a entrada Telegram aguardam validação. Use documentos fictícios.

[Workflows](workflows) · [Extrator](media/worker.py) · [Regras monetárias](workflows/validate.cjs) · [Banco](database) · [Autor](https://github.com/iamraphael33)

## Conferência de valores

O validador diferencia o ponto final de dígitos extras após os centavos. Uma corrida de Uber classificada fora de transporte exige correção manual. Essa regra é uma heurística limitada, sem reclassificação automática.

## Ambiente leve para testes

O arquivo opcional requer Docker Compose 2.24.4 ou superior. Para abrir o editor local com PostgreSQL sem iniciar o Ollama, prepare o `.env` conforme o guia de instalação. Use um projeto por vez em máquinas com pouca memória.

```sh
docker compose -f docker-compose.yml -f compose.leve.yaml config --services
docker compose -f docker-compose.yml -f compose.leve.yaml up -d
```

Repita os dois parâmetros `-f` ao gerenciar esse ambiente. O modo leve não desliga contêineres já ativos e não substitui o modelo por uma API. Mantenha as automações que exigem IA local desativadas. O procedimento completo do guia continua disponível para quem usa o modelo local.
