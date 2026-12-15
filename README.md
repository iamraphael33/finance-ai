# finance-ai

## Dashboard interativo 3.0

[Baixar o painel para abrir no navegador](dashboard/index.html) · [Vídeo de 36 segundos](dashboard/Demo.mp4) · [Instalação e n8n](dashboard/README.md) · [Prompt para Google AI Studio](dashboard/AI-Studio.md)

![Visão geral de Finance AI](dashboard/Painel.jpg)

O painel inclui uma demonstração offline e uma conexão opcional de leitura. No GitHub, use **Download raw file** para salvar o HTML. Os exemplos e vídeos anteriores continuam disponíveis abaixo.

**Projeto 03 · Triagem de despesas com n8n, OCR e áudio**

[Vídeo de 35 segundos](docs/Finance.mp4) · [Demo n8n](workflows/Demo.json) · [Versão avançada](workflows/Finance.json) · [Implantação](docs/Implantacao.md) · [Entrevista](docs/Entrevista.md) · [Roadmap](ROADMAP.md)

## Experimente sem credenciais

Abra index.html no navegador. Adicione o exemplo do mercado, depois “Metrô 8,50”, “Padaria ilegível” e novamente “Metrô 8,50”. A soma parcial permanece R$ 51,40. Recarregue para reiniciar. O vídeo mostra essa interface. A demo simula o texto já extraído e usa uma cópia dos scripts de conferência e soma do fluxo manual. Também é possível importar Demo.json no n8n e executar os quatro exemplos.

## Arquitetura avançada

```mermaid
flowchart TD
 A[Imagem] --> B[Tesseract]
 C[Áudio] --> D[faster-whisper]
 B --> E[Fila PostgreSQL]
 D --> E
 F[Gatilho n8n] --> G[Reservar uma despesa]
 E --> G
 G --> H[Agente Ollama]
 I[Memória por arquivo] <--> H
 J[Consulta de categoria] --> H
 H --> K{Valor e categoria válidos?}
 K -->|Sim| L[Proposta em centavos]
 K -->|Não| M[Motivo da pendência]
 M --> N[Revisão no banco]
 L --> N
```

![Fluxo avançado importado no editor n8n com credenciais pendentes](docs/Fluxo.png)

O extrator identifica cada arquivo pelo SHA-256 dos bytes. A cada cinco minutos o agente pode analisar uma entrada. A validação exige um único valor decimal positivo com vírgula e duas casas, sem separador de milhares, presente na origem e igual ao valor sugerido. Fala transcrita por extenso ou com vários preços tende a exigir revisão. Todos os resultados ficam para conferência. Não há conexão bancária ou movimentação de dinheiro.

## Testes e alcance

Execute `node tests/test.cjs` na raiz com Node.js 22 ou superior. O teste executa scripts dos JSON locais, verifica o total, duplicatas, valores inválidos, formato e conexões. Use apenas arquivos de confiança.

Validados localmente a demo no navegador, os testes de código, a importação do fluxo avançado e uma leitura sintética de “TOTAL 42,90” pelo Tesseract com idioma inglês. Pendentes a pilha Docker completa, OCR em português, áudio, inferência e persistência real. Nenhum dado pessoal é necessário.
