function Write-AtomicFile {
    [CmdletBinding(SupportsShouldProcess)]
    param(
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][AllowEmptyString()][string]$Content
    )

    $target = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Path)
    if (-not $PSCmdlet.ShouldProcess($target, 'Write file')) { return }

    $temp = "$target.$PID.tmp"
    try {
        # UTF-8 with no BOM: the one PowerShell 5.1 adds breaks strict JSON parsers.
        [System.IO.File]::WriteAllText($temp, $Content, [System.Text.UTF8Encoding]::new($false))
        if ([System.IO.File]::Exists($target)) { [System.IO.File]::Replace($temp, $target, [NullString]::Value) }
        else { [System.IO.File]::Move($temp, $target) }
    }
    finally {
        if ([System.IO.File]::Exists($temp)) { [System.IO.File]::Delete($temp) }
    }
}
