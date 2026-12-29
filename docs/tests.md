# Testes e critérios de aceitação

Use Node 24 na raiz. O teste básico não precisa de credenciais.

```sh
node workflows/build.cjs
node tests/test.cjs
npm install --prefix /tmp/finance-test @electric-sql/pglite@0.6.4
NODE_PATH=/tmp/finance-test/node_modules node tests/test.cjs --db
```

O gerador é a fonte dos JSON. Após editar validate.cjs ou build.cjs, gere novamente os fluxos. Os 100 casos são variações de sete famílias de texto, incluindo valores por extenso, milhares e conteúdo truncado. Casos extras cobrem troco, percentuais, negativos e moeda estrangeira. Não constituem uma medição de acurácia da IA.

O teste SQL aplica a migração duas vezes, reserva cinco itens, simula perda da reserva, confronta duplicatas, aprova, corrige e rejeita, verifica conflito e total de 4.390 centavos e recupera uma terceira tentativa vencida.

## Interface e mídia

Instale as dependências com `python -m pip install -r tests/requirements.txt` em ambiente virtual e `python -m playwright install chromium`. Inicie a demo conforme o README. Em outro terminal rode `python tests/dashboard.py`. O roteiro verifica os totais e os downloads CSV e Excel. Para `python tests/media_test.py` instale Poppler e Tesseract com idioma por. O teste gera um PDF e sua versão PNG com o mesmo valor.

Para comparar Whisper, monte uma pasta separada com pares nome.wav e nome.txt. Execute a partir da raiz em Bash, com a imagem do extrator construída.

```sh
docker compose run --rm -v "$PWD/tests:/tests:ro" -v "$PWD/amostras:/amostras:ro" extrator python /tests/compare_audio.py /amostras
```

O script compara tiny, base e small por tempo de transcrição e correspondência textual exata. Os modelos serão baixados. Esse indicador não mede sozinho o acerto monetário.

## Validação integrada pendente

1. Faça um teste por modalidade com rótulos humanos independentes e repita o mesmo arquivo. Verifique uma única linha para bytes idênticos.
2. Interrompa o Ollama e verifique tentativas e recuperação. Simule dois operadores decidindo o mesmo item. Apenas uma decisão deve persistir.
3. Execute tests/metrics.sql no psql. Preencha referencia com ID, centavos corretos e categoria de cada documento e repita a última consulta na mesma sessão. Compare cobertura e precisão por modalidade. A latência começa na fila após extração e exclui a decisão humana.
4. Compare separadamente com uma classificação por regras em amostra idêntica. Reporte tamanho, falhas e abstenções. Não use o saldo da demo como resultado real.

## Ensaio da fila sem chave de API

Na raiz do repositório, com Node 24 e npm, execute no PowerShell ou Bash.

```sh
npm install --prefix tests --no-save --package-lock=false @electric-sql/pglite@0.6.4
node tests/test.cjs --db
node tests/pipeline.cjs
```

A instalação baixa a dependência. O ensaio usa uma base PGlite descartável em memória. Executa as consultas e os nós de código dos JSON locais, com respostas de IA e decisões humanas simuladas. Use apenas código de confiança. Dispensa Docker e credenciais. O teste não inicia n8n, PostgreSQL externo nem o servidor do painel.

| Entrada fictícia | Resultado esperado |
|---|---|
| Compra de R$ 42,90 | Aprovação original |
| Mesmo estabelecimento, data e valor | Possível duplicata rejeitada |
| SUB TOTAL 42,90 | Aprovação original bloqueada. Correção simulada para R$ 12,50 |
| (R$ 1.042,90) | Sinal incerto. Rejeição |
| R$ 48,00 com proposta de R$ 84,00 | Divergência. Rejeição |
| Três falhas de comunicação | Duas esperas simuladas e estado de erro |

O saldo esperado é de 5.540 centavos. A repetição de cada decisão deve resultar em conflito. A heurística atual precisa de data e estabelecimento ou de documento e CNPJ além do valor para apontar duplicatas. Uma coincidência isolada de valor e loja não basta.
