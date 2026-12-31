$ErrorActionPreference = 'Stop'
$raiz = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$destino = Join-Path $env:LOCALAPPDATA 'Finance-AI\Benchmarks\V2'
New-Item -ItemType Directory -Force -Path $destino | Out-Null
$base = @('run','--rm','--pull=never','--entrypoint','node',
    '-v',"${raiz}\benchmark:/app/benchmark:ro",
    '-v',"${raiz}\workflows:/app/workflows:ro",
    '-v',"${destino}:/dados",'-w','/app/benchmark/v2')
$imagem = 'finance-ai-painel:latest'
function Invoke-FinanceOffline {
    docker @base --network none $imagem @args
    if ($LASTEXITCODE -ne 0) { throw 'Falha no comando offline.' }
}
Invoke-FinanceOffline test.cjs
while ($true) {
    Invoke-FinanceOffline executar.cjs status
    Write-Host '1 Testar offline | 2 Groq 120B | 3 Gemini | 4 Comparar | 5 Abrir pasta | 0 Sair'
    $acao = Read-Host 'Opcao'
    if ($acao -eq '0') { break }
    if ($acao -eq '1') { Invoke-FinanceOffline test.cjs; continue }
    if ($acao -eq '5') { Invoke-Item $destino; continue }
    if ($acao -notin @('2','3','4')) { continue }
    $fase = Read-Host 'Fase dev ou final'
    if ($fase -cnotin @('dev','final')) { continue }
    if ($acao -eq '4') { Invoke-FinanceOffline executar.cjs comparar $fase; continue }
    $nome = if ($acao -eq '2') { 'groq120' } else { 'google' }
    $max = Read-Host "Novas chamadas REAIS a $nome (1 a 100, podem gerar custo). Enter cancela"
    if ($max -notmatch '^(100|[1-9][0-9]?)$') { continue }
    $chave = Read-Host "Chave de $nome" -AsSecureString
    try {
        [System.Net.NetworkCredential]::new('', $chave).Password.Trim() |
            docker @base -i $imagem executar.cjs real $fase $nome $max
        if ($LASTEXITCODE -ne 0) { Write-Warning 'Lote interrompido. Confira o erro antes de retomar.' }
    } finally { $chave.Dispose() }
}
