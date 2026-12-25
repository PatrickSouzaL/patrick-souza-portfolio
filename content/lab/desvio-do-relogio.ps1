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
            # O cabeçalho corta os milissegundos: soma meio segundo e desconta metade da ida e volta.
            ($remote.AddMilliseconds(500) - $start.AddTicks(($end - $start).Ticks / 2)).TotalSeconds
        }
        catch { Write-Verbose "Sem resposta de ${u}: $($_.Exception.Message)" }
    })

    # Vence o maior grupo que concorda entre si. Uma resposta velha de cache fica de fora.
    $best = @()
    foreach ($sample in $samples) {
        $group = @($samples | Where-Object { [math]::Abs($_ - $sample) -le $WindowSeconds } | Sort-Object)
        if ($group.Count -gt $best.Count) { $best = $group }
    }
    if ($best.Count -lt 2) { throw 'Menos de duas fontes concordam.' }

    [pscustomobject]@{
        Agreeing     = $best.Count
        Queried      = $Uri.Count
        DriftSeconds = [math]::Round($best[[math]::Floor(($best.Count - 1) / 2)], 1)
    }
}
