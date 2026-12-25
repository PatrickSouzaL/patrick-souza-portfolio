function Invoke-Runbook {
    [CmdletBinding(SupportsShouldProcess, ConfirmImpact = 'High')]
    param(
        [Parameter(Mandatory)][string]$Target,
        [Parameter(Mandatory)][System.Collections.Specialized.OrderedDictionary]$Steps
    )

    $failed = $false
    foreach ($name in $Steps.Keys) {
        $status = 'Skipped'; $detail = $null
        if (-not $failed -and $PSCmdlet.ShouldProcess($Target, $name)) {
            try { $null = & $Steps[$name] $Target; $status = 'OK' }
            catch { $failed = $true; $status = 'Failed'; $detail = $_.Exception.Message }
        }
        [pscustomobject]@{ Step = $name; Status = $status; Detail = $detail }
    }
}

$plan = [ordered]@{
    'Block sign-in'   = { param($user) "would block $user" }
    'Revoke sessions' = { param($user) "would revoke $user" }
    'Free licenses'   = { param($user) "would free $user" }
}
Invoke-Runbook -Target 'ana@contoso.com' -Steps $plan -WhatIf
