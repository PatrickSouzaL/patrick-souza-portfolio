# Confere os snippets do lab. Roda igual no Windows PowerShell 5.1 e no PowerShell 7.
#   lab.tests.ps1        os trechos em portugues
#   lab.tests.ps1 en     os trechos em ingles: mesmo codigo, com mensagens traduzidas
param([ValidateSet('pt', 'en')][string]$Language = 'pt')
$ErrorActionPreference = 'Stop'
$texts = @{
    pt = @{ Folder = 'content\lab'; Sources = 'Contadores do disco', 'HealthStatus do Windows'; Steps = 'OK,Falhou,Ignorada' }
    en = @{ Folder = 'content\lab\en'; Sources = 'Disk counters', 'Windows HealthStatus'; Steps = 'OK,Failed,Skipped' }
}[$Language]
$lab = Join-Path (Split-Path (Split-Path $PSScriptRoot)) $texts.Folder
Get-ChildItem $lab -Filter *.ps1 | ForEach-Object { . $_.FullName } | Out-Null

$script:failures = 0
function Assert-That([bool]$Condition, [string]$Name) {
    if ($Condition) { Write-Output "ok    $Name" } else { $script:failures++; Write-Output "FALHA $Name" }
}

$work = Join-Path ([IO.Path]::GetTempPath()) "lab-$PID"
$null = New-Item -ItemType Directory $work
try {
    [IO.File]::WriteAllBytes("$work\local.bin", [byte[]]::new(20MB))
    [IO.File]::WriteAllBytes("$work\nuvem.bin", [byte[]]::new(30MB))
    (Get-Item "$work\nuvem.bin").Attributes = 'Offline'
    # So formatos e faixas: nenhum dado da maquina que roda o teste vai para o log.
    $health = Get-MachineHealth
    $disks = @($health.Disks)
    Assert-That ($disks.Count -ge 1 -and @($disks | Where-Object { $_.Health -notin 'Healthy', 'Warning', 'Unhealthy', 'Unknown' }).Count -eq 0) 'saude: le o estado de cada disco'
    Assert-That (@($disks | Where-Object { $_.Source -notin $texts.Sources }).Count -eq 0) 'saude: toda leitura diz de onde veio'
    Assert-That (@($disks | Where-Object { "$($_.TemperatureC)" -eq '0' -or "$($_.TemperatureC)" -eq '' -or "$($_.WearPct)" -eq '' }).Count -eq 0) 'saude: leitura ausente nao vira zero nem vazio'
    Assert-That ($health.Memory.UsedPct -gt 0 -and $health.Memory.UsedPct -le 100) 'saude: uso de memoria em porcentagem'
    Assert-That ($health.Memory.SlotsTotal -ge $health.Memory.SlotsUsed) 'saude: slots usados cabem no total'

    $usage = Get-LocalDiskUsage $work
    Assert-That ($usage.LocalGB -eq 0.02 -and $usage.CloudGB -eq 0.03) 'disco: separa local de nuvem'

    $drift = Get-ClockDrift
    Assert-That ($drift.Agreeing -ge 2 -and [math]::Abs($drift.DriftSeconds) -lt 300) "relogio: $($drift.Agreeing) de $($drift.Queried) fontes concordam"
    $threw = $false
    try { Get-ClockDrift -Uri 'https://localhost:1' | Out-Null } catch { $threw = $true }
    Assert-That $threw 'relogio: recusa concluir com uma fonte so'

    $file = "$work\r.json"
    Write-AtomicFile $file '{"v":1}'
    Write-AtomicFile $file '{"v":"a"}'
    Assert-That ([IO.File]::ReadAllText($file) -eq '{"v":"a"}') 'gravacao: troca o conteudo'
    Assert-That ([IO.File]::ReadAllBytes($file)[0] -ne 0xEF) 'gravacao: sem BOM'
    Assert-That (@(Get-ChildItem $work -Filter *.tmp).Count -eq 0) 'gravacao: sem sobra temporaria'
    Write-AtomicFile "$work\nao.json" 'x' -WhatIf 6>$null
    Assert-That (-not (Test-Path "$work\nao.json")) 'gravacao: -WhatIf nao grava'

    $steps = [ordered]@{ um = { 'ok' }; dois = { throw 'erro simulado' }; tres = { 'nunca' } }
    $run = @(Invoke-Runbook -Target 'ana@contoso.com' -Steps $steps -Confirm:$false)
    Assert-That (($run.Status -join ',') -eq $texts.Steps) 'roteiro: para na primeira falha'
}
finally { Remove-Item $work -Recurse -Force }

Write-Output "PowerShell $($PSVersionTable.PSVersion), trechos em ${Language}: $script:failures falha(s)"
exit $script:failures
