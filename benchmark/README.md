# Comparação de triagem financeira

Node 24, sem pacotes adicionais. Execute na raiz. O primeiro comando mostra os modelos e o segundo confere os gabaritos, a validação, os adaptadores, o custo e a pontuação com respostas simuladas.

    node benchmark/run.cjs
    node benchmark/test.cjs

Esses resultados não medem acurácia de modelo. São oito textos simples, oito complexos e oito que exigem abstenção. Cada linha de casos.json traz texto, valor, categoria, grupo e, opcionalmente, origem. Os três grupos são intercalados. Só o texto e a instrução comum seguem na requisição. O teste avalia a etapa posterior à extração, sem medir OCR ou transcrição. Não altera o n8n, o PostgreSQL nem o modelo do workflow 02.

## Ensaio opcional com cobrança

Revise os casos sintéticos e as tarifas antes de executar. Use variáveis de ambiente privadas OPENAI_API_KEY, GROQ_API_KEY e GEMINI_API_KEY, somente para o provedor testado. Não coloque chaves no Git nem na linha de comando. Não use documentos reais. Cada execução inicia do primeiro caso. Comece com 1 chamada e use 3 para conferir uma de cada grupo. O lote de 24 inclui os mesmos casos iniciais. Não há repetição automática. O primeiro erro HTTP, timeout ou falha de rede interrompe o lote. Uma chamada interrompida pode ser faturada.

Exemplo para PowerShell 7 após autorizar o gasto e disponibilizar as credenciais no ambiente. Cada linha com --real envia dados e pode gerar custo. O diretório privado é ignorado pelo Git.

    New-Item -ItemType Directory -Force privado
    node benchmark/run.cjs --real openai 24 > privado/openai.json
    node benchmark/run.cjs --real groq 24 > privado/groq.json
    node benchmark/run.cjs --real google 24 > privado/google.json
    node benchmark/compare.cjs privado/openai.json privado/groq.json privado/google.json

Em PowerShell 5.1, substitua cada redirecionamento por um pipe para Out-File -Encoding utf8 seguido pelo caminho. Use uma rodada completa por modelo. Os relatórios guardam métricas por caso e não incluem respostas brutas nem chaves. Consulte o painel de cada provedor para conciliar a cobrança.

## Critérios

A comparação exige três ou quatro lotes completos de modelos distintos, com uso informado. Valor exato vale 30 pontos, categoria 20, acerto conjunto dos casos complexos com validação 15 e abstenção explícita nos casos de risco 15. Resposta inválida não ganha pontos por abstenção. Uma proposta de risco que passa pelo validador impede nota final para aquele modelo. O tempo p95 e o custo estimado recebem até 10 pontos cada, proporcionais ao menor valor dividido pelo observado. O p95 inclui rede. A amostra pequena serve para triagem inicial, sem inferir desempenho em escala.

## Preços de referência em USD por milhão de tokens de texto

Consulta em 29/12/2026. Tarifas padrão de entrada e saída sem cache, descontos, impostos ou câmbio. A estimativa usa os tokens reportados. A geração é limitada a 1.024 tokens solicitados por chamada. O esforço de raciocínio é configurado por provedor e pode afetar a comparação.

| Modelo | Entrada | Saída |
|---|---:|---:|
| [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna) | 0,10 | 0,50 |
| [GPT-OSS 120B na Groq](https://console.groq.com/docs/model/openai/gpt-oss-120b) | 0,33 | 0,71 |
| [GPT-OSS 20B na Groq](https://console.groq.com/docs/model/openai/gpt-oss-20b) | 0,17 | 0,36 |
| [Gemini 3.1 Flash-Lite](https://ai.google.dev/gemini-api/docs/pricing) | 0,25 | 1,50 |

A OpenAI [anunciou a retirada do GPT-5.4 nano](https://developers.openai.com/api/docs/deprecations) e indica o Luna como substituto. Os adaptadores usam Chat Completions com configurações próprias. A disponibilidade e a compatibilidade de cada conta ainda precisam de validação ao vivo.

### GPT-OSS 120B na Groq

No bloco abaixo, use `--real groq120 1 --stdin` para o primeiro caso. O seletor `groq` continua apontando para o 20B. Use a chave Groq em ambos. Salve os resultados em arquivos distintos. Para comparar sem o Luna, passe os três relatórios completos (20B, 120B, Gemini) ao compare.cjs. As notas de custo e latência são relativas ao conjunto de modelos utilizado. Recalcule ao incluir o quarto modelo.

### Groq no Docker com PowerShell 5.1

A pausa de 13 segundos entre respostas e novas chamadas da Groq fica fora da medição de latência. São 299 segundos de espera no lote de 24. Não há coordenação entre execuções. Use um lote por vez e confira a cota disponível. Se ocorrer HTTP 429, o lote para e indica esperarSegundos quando o provedor retorna Retry-After em segundos.

O exemplo envia um caso fictício à Groq. A chave digitada fica mascarada e segue pela entrada padrão do contêiner. Cole o bloco inteiro, depois digite a chave no prompt. Não coloque a chave no código.

    & {
      $segredo = Read-Host "Chave Groq" -AsSecureString
      try {
        [System.Net.NetworkCredential]::new("", $segredo).Password |
          docker run --rm -i --pull=never --entrypoint node -v "${PWD}\benchmark:/teste/benchmark:ro" -v "${PWD}\workflows:/teste/workflows:ro" -w /teste finance-ai-painel:latest benchmark/run.cjs --real groq 1 --stdin
      } finally {
        $segredo.Dispose()
      }
    }

### Gemini 3.1 Flash-Lite

No mesmo bloco PowerShell acima, troque o texto do prompt para "Chave Gemini" e os argumentos finais por `--real google 1 --stdin`. Use a chave do projeto Google AI Studio escolhido. Verifique o plano e as cotas antes de executar. Envie somente dados fictícios.

Para uma cota de 15 requisições por minuto, o benchmark espera 5 segundos após cada resposta antes da próxima chamada do lote Google. Isso soma 115 segundos de pausas em 24 casos. A latência reportada exclui essas pausas. O intervalo não controla outras execuções, consumo de tokens ou limites diários do projeto.

### GPT-6 Luna

Use o mesmo bloco Docker com a chave da OpenAI e os argumentos finais `--real openai 1 --stdin` somente se o projeto tiver acesso à API e orçamento autorizado. As cotas de requisições não garantem saldo disponível. O lote OpenAI aguarda 7 segundos entre respostas e novas chamadas, fora da latência medida. Em HTTP 429 o teste para sem repetir. O campo codigo, quando disponível, diferencia saldo esgotado (credit_balance_exhausted), cota insuficiente (insufficient_quota), limite de gastos e frequência excessiva (rate_limit_exceeded).
