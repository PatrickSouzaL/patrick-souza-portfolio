function Get-LocalDiskUsage {
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$Path)

    # OFFLINE | RECALL_ON_OPEN | RECALL_ON_DATA_ACCESS
    $cloudOnly = 0x1000 -bor 0x40000 -bor 0x400000
    $local = 0L; $cloud = 0L

    Get-ChildItem -LiteralPath $Path -File -Recurse -Force -ErrorAction SilentlyContinue |
        ForEach-Object {
            if ([int]$_.Attributes -band $cloudOnly) { $cloud += $_.Length }
            else { $local += $_.Length }
        }

    [pscustomobject]@{
        Path    = $Path
        LocalGB = [math]::Round($local / 1GB, 2)
        CloudGB = [math]::Round($cloud / 1GB, 2)
    }
}
