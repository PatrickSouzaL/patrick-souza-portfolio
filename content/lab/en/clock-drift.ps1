function Get-ClockDrift {
    [CmdletBinding()]
    param(
        [string[]]$Uri = @('https://www.cloudflare.com', 'https://www.google.com', 'https://www.apple.com'),
        [double]$WindowSeconds = 2
    )

    $samples = @(foreach ($u in $Uri) {
        try {
            $request = [System.Net.WebRequest]::Create($u)
            $request.Method = 'HEAD'
            $request.Timeout = 5000
            $start = [datetime]::UtcNow
            $response = $request.GetResponse()
            $end = [datetime]::UtcNow
            $remote = [datetimeoffset]::Parse($response.Headers['Date'], [cultureinfo]::InvariantCulture).UtcDateTime
            $response.Close()
            # The header drops the milliseconds: add half a second and take off half the round trip.
            ($remote.AddMilliseconds(500) - $start.AddTicks(($end - $start).Ticks / 2)).TotalSeconds
        }
        catch { Write-Verbose "No answer from ${u}: $($_.Exception.Message)" }
    })

    # The largest group that agrees wins. A stale answer from a cache is left out.
    $best = @()
    foreach ($sample in $samples) {
        $group = @($samples | Where-Object { [math]::Abs($_ - $sample) -le $WindowSeconds } | Sort-Object)
        if ($group.Count -gt $best.Count) { $best = $group }
    }
    if ($best.Count -lt 2) { throw 'Fewer than two sources agree.' }

    [pscustomobject]@{
        Agreeing     = $best.Count
        Queried      = $Uri.Count
        DriftSeconds = [math]::Round($best[[math]::Floor(($best.Count - 1) / 2)], 1)
    }
}
