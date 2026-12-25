function Write-AtomicFile {
    [CmdletBinding(SupportsShouldProcess)]
    param(
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][AllowEmptyString()][string]$Content
    )

    $target = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Path)
    if (-not $PSCmdlet.ShouldProcess($target, 'Gravar arquivo')) { return }

    $temp = "$target.$PID.tmp"
    try {
        # UTF-8 sem BOM: o BOM do PowerShell 5.1 derruba parsers estritos de JSON.
        [System.IO.File]::WriteAllText($temp, $Content, [System.Text.UTF8Encoding]::new($false))
        if ([System.IO.File]::Exists($target)) { [System.IO.File]::Replace($temp, $target, [NullString]::Value) }
        else { [System.IO.File]::Move($temp, $target) }
    }
    finally {
        if ([System.IO.File]::Exists($temp)) { [System.IO.File]::Delete($temp) }
    }
}
