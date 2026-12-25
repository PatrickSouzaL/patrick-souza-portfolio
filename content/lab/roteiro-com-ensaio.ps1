function Invoke-Runbook {
    [CmdletBinding(SupportsShouldProcess, ConfirmImpact = 'High')]
    param(
        [Parameter(Mandatory)][string]$Target,
        [Parameter(Mandatory)][System.Collections.Specialized.OrderedDictionary]$Steps
    )

    $failed = $false
    foreach ($name in $Steps.Keys) {
        $status = 'Ignorada'; $detail = $null
        if (-not $failed -and $PSCmdlet.ShouldProcess($Target, $name)) {
            try { $null = & $Steps[$name] $Target; $status = 'OK' }
            catch { $failed = $true; $status = 'Falhou'; $detail = $_.Exception.Message }
        }
        [pscustomobject]@{ Step = $name; Status = $status; Detail = $detail }
    }
}

$plan = [ordered]@{
    'Bloquear acesso'  = { param($user) "bloquearia $user" }
    'Revogar sessões'  = { param($user) "revogaria $user" }
    'Liberar licenças' = { param($user) "liberaria $user" }
}
Invoke-Runbook -Target 'ana@contoso.com' -Steps $plan -WhatIf
