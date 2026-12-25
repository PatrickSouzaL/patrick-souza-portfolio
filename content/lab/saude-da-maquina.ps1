function Get-MachineHealth {
    <#
    .SYNOPSIS
        Saúde do disco e da memória em um objeto só, com a origem de cada leitura.
    .NOTES
        Somente leitura. Desgaste e temperatura exigem PowerShell como administrador.
    #>
    [CmdletBinding()]
    param()

    $disks = @(foreach ($disk in Get-PhysicalDisk) {
        # Nem todo disco responde. Leitura ausente não é zero: vira 'não informado'.
        $counter = $disk | Get-StorageReliabilityCounter -ErrorAction SilentlyContinue
        [pscustomobject]@{
            Disk         = '{0} {1}, {2:N0} GB' -f $disk.BusType, $disk.MediaType, ($disk.Size / 1GB)
            Health       = "$($disk.HealthStatus)"
            WearPct      = if ($null -ne $counter.Wear) { $counter.Wear } else { 'não informado' }
            TemperatureC = if ($counter.Temperature -gt 0) { $counter.Temperature } else { 'não informado' }
            Source       = if ($counter) { 'Contadores do disco' } else { 'HealthStatus do Windows' }
        }
    })

    $os      = Get-CimInstance Win32_OperatingSystem
    $modules = @(Get-CimInstance Win32_PhysicalMemory)
    $memory  = [pscustomobject]@{
        UsedPct      = [math]::Round(100 * (1 - $os.FreePhysicalMemory / $os.TotalVisibleMemorySize), 1)
        SlotsUsed    = $modules.Count
        SlotsTotal   = [int](Get-CimInstance Win32_PhysicalMemoryArray | Measure-Object MemoryDevices -Sum).Sum
        # O que o pente promete contra o que a placa entrega.
        RatedMTs     = ($modules | Measure-Object Speed -Minimum).Minimum
        EffectiveMTs = ($modules | Measure-Object ConfiguredClockSpeed -Minimum).Minimum
    }

    # Cada recomendação é uma regra: a condição, a gravidade e o que fazer.
    $advice = @(
        if ($disks.Health -contains 'Unhealthy') { 'Crítica: disco com falha. Copiar os dados antes de qualquer teste.' }
        if ($memory.UsedPct -ge 90) { 'Alta: memória no limite. Ver o que está aberto antes de culpar o disco.' }
        if ($memory.EffectiveMTs -lt $memory.RatedMTs) { 'Informativa: memória abaixo da velocidade nominal.' }
    )

    [pscustomobject]@{ Disks = $disks; Memory = $memory; Advice = $advice }
}
