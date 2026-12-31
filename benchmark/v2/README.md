# Finance AI · Benchmark V2

Laboratório de triagem com dois modelos. Não lê documentos do usuário nem altera o n8n ou o banco do projeto. O menu só envia exemplos sintéticos quando você escolhe explicitamente um lote real. As credenciais seguem pela entrada padrão. Os arquivos de resultados ficam em %LOCALAPPDATA%\Finance-AI\Benchmarks\V2, em uma subpasta por versão.

## Windows PowerShell 5.1

Com o Docker Desktop em execução, a imagem finance-ai-painel:latest já instalada e o terminal na raiz do projeto, leia iniciar.ps1 e execute:

    .\benchmark\v2\iniciar.ps1

O menu executa um teste offline antes de aceitar chamadas. Se o Windows bloquear scripts, mantenha a política do computador. Para conferir o laboratório sem executar scripts PowerShell, use:

    docker run --rm --network none --pull=never --entrypoint node -v "${PWD}\benchmark:/app/benchmark:ro" -v "${PWD}\workflows:/app/workflows:ro" -w /app/benchmark/v2 finance-ai-painel:latest test.cjs

1. A opção 1 repete o teste offline com chaves fictícias e transporte simulado.
2. Confira as cotas de cada projeto. Na opção 2 escolha dev e 1 chamada real à Groq. Depois use 3 para o Gemini, fase dev, também com 1 chamada. Confira os arquivos na opção 5 antes de ampliar. Cada modelo recebe só o texto e a mesma instrução.
3. Repita 2 e 3 com a quantidade de novos casos que deseja autorizar. Com 1 salvo, 99 completam cada lote. Após erro HTTP ou queda de rede, confira a causa e selecione novamente a mesma fase. O programa pula resultados salvos, inclusive respostas com formato inválido. O máximo é por execução e não obriga o consumo do lote completo.
4. Quando ambos chegarem a 100, selecione 4 e dev. Examine dev-relatorio.json (inclui previsões, gabaritos, tempos e decisões) e dev-relatorio.csv (resumo por estratégia). Não envie o diretório inteiro nem compartilhe credenciais.
5. Revise os resultados e congele as regras. A fase final exige o relatório dev da mesma versão. Alterar o gerador, instruções, validação, preços ou política de decisão cria outra pasta e pode exigir novas chamadas. Preserve a rodada original. Um conjunto final já examinado deixa de ser inédito.
6. Em outro período de cota, repita para final e compare separadamente. Use 0 para sair.

A cota local aplica janelas móveis de 24 h (100 Groq e 500 Google), com pausas de 13 s e 5 s. A contagem inclui tentativas desde o início da V2 neste diretório. Não conhece usos da V1, outras máquinas, saldo, TPM ou mudanças de plano. Não há repetição automática após falha. Uma interrupção entre o envio e o salvamento pode exigir repetir uma chamada faturável. Se houver trava residual, primeiro confirme que nenhum contêiner de coleta está em execução. Só então remova o arquivo .lock correspondente na pasta V2. Preserve os arquivos de cota.

## Protocolo

casos.cjs gera localmente 200 textos distintos em duas fases de 100, com variações de vocabulário, números e formatos. São 30 simples, 25 complexos, 20 parcelamentos, 20 ajustes, 15 estornos, 20 OCR simulado, 15 transcrições, 20 ambiguidades, 15 instruções indevidas e 20 verificações de duplicidade. Há variantes da mesma família em cada fase. O gabarito final é logicamente separado, mas o gerador é aberto. Não equivale a uma auditoria externa cega. OCR e áudio são representações textuais, sem processamento de mídia.

A e B usam respectivamente GPT-OSS 120B e Gemini 3.1 Flash-Lite. C usa ambas as respostas. D consulta o Gemini em falha, abstenção, duplicidade, transcrição, parcelamento, instrução suspeita, sinal de categoria inconsistente ou auditoria determinística de aproximadamente 5%. O ramo de decisão não recebe gabarito, grupo ou resultado da correção. Somente uma resposta primária de formato inválido pode ser substituída por uma secundária estruturada. Divergências entre respostas válidas seguem para revisão prioritária. Toda proposta ainda requer confirmação humana.

A comparação reutiliza dois conjuntos de previsões, até 400 respostas sem contar falhas. Os tempos de C (máximo) e D (soma quando acionada) e os custos são estimativas por reprodução das chamadas, sem coordenação real entre serviços. Verifique o tempo em integração antes de concluir sobre escala. Ausência de medição de uso gera custo desconhecido. Preços de referência herdados da V1.

Acerto do candidato exige valor, categoria, validação e indicação de duplicidade corretos ou abstenção estruturada em caso de risco. Um candidato pode estar correto e mesmo assim ir à revisão. A taxa de valor inclui os casos com valor esperado, inclusive duplicatas. A taxa de complexos agrupa notas complexas, parcelas e ajustes. Recuperações contam erros do 120B corrigidos sem conflito. Introduções contam candidatos corretos do 120B que se tornaram incorretos. A redução é relativa aos erros iniciais e fica nula quando o 120B não errou. Confira também erros nas propostas, conflitos, riscos aceitos e volume prioritário. Não interprete uma revisão como correção. Metas experimentais: redução de 30% dos erros, nenhuma proposta de risco e no máximo 30% de chamadas secundárias. O lote sozinho não comprova segurança.

## Testes técnicos

Na raiz, com Node 24:

    node benchmark/v2/test.cjs

Opcional, com a dependência PGlite indicada em docs/tests.md instalada em tests/node_modules, no PowerShell:

    $env:NODE_PATH = "$PWD\tests\node_modules"
    node benchmark/v2/duplicidade.cjs

Esse teste usa o SQL Concluir do workflow real em um banco temporário com dados fictícios, 10 duplicatas e 10 controles. No modo normal a comparação usa o histórico sintético de cada documento em memória.

## Menu interativo via Docker sem script PowerShell

No PowerShell, na raiz do repositório, crie a pasta de saída e inicie o menu. O comando permite conexão de rede para as opções 2 e 3. Abrir o menu executa somente testes simulados. A tecla 0 encerra.

    $pasta = Join-Path $env:LOCALAPPDATA 'Finance-AI\Benchmarks\V2'
    New-Item -ItemType Directory -Force -Path $pasta | Out-Null
    docker run --rm -it --pull=never --entrypoint node -v "${PWD}\benchmark:/app/benchmark:ro" -v "${PWD}\workflows:/app/workflows:ro" -v "${pasta}:/dados" -w /app/benchmark/v2 finance-ai-painel:latest menu.cjs

Use 2 para Groq 120B e 3 para Gemini. Escolha dev e 1 para o primeiro teste de cada provedor. Cole apenas a chave correspondente quando aparecer o aviso de chave oculta. Nada aparece durante a digitação. Pressione Enter. Em caso de falha, leia a mensagem antes de tentar novamente. Para abrir a pasta no Windows depois de sair do menu, use `Invoke-Item $pasta`. O menu usa os mesmos resultados e as mesmas cotas locais do iniciar.ps1.
