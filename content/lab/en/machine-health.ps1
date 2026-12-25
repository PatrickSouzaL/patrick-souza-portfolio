function Get-MachineHealth {
    <#
    .SYNOPSIS
        Disk and memory health in a single object, with the source of each reading.
    .NOTES
        Read-only. Wear and temperature require PowerShell as administrator.
    #>
    [CmdletBinding()]
    param()

    $disks = @(foreach ($disk in Get-PhysicalDisk) {
        # Not every disk answers. A missing reading is not zero: it becomes 'not reported'.
        $counter = $disk | Get-StorageReliabilityCounter -ErrorAction SilentlyContinue
        [pscustomobject]@{
            Disk         = '{0} {1}, {2:N0} GB' -f $disk.BusType, $disk.MediaType, ($disk.Size / 1GB)
            Health       = "$($disk.HealthStatus)"
            WearPct      = if ($null -ne $counter.Wear) { $counter.Wear } else { 'not reported' }
            TemperatureC = if ($counter.Temperature -gt 0) { $counter.Temperature } else { 'not reported' }
            Source       = if ($counter) { 'Disk counters' } else { 'Windows HealthStatus' }
        }
    })

    $os      = Get-CimInstance Win32_OperatingSystem
    $modules = @(Get-CimInstance Win32_PhysicalMemory)
    $memory  = [pscustomobject]@{
        UsedPct      = [math]::Round(100 * (1 - $os.FreePhysicalMemory / $os.TotalVisibleMemorySize), 1)
        SlotsUsed    = $modules.Count
        SlotsTotal   = [int](Get-CimInstance Win32_PhysicalMemoryArray | Measure-Object MemoryDevices -Sum).Sum
        # What the module promises against what the board delivers.
        RatedMTs     = ($modules | Measure-Object Speed -Minimum).Minimum
        EffectiveMTs = ($modules | Measure-Object ConfiguredClockSpeed -Minimum).Minimum
    }

    # Each recommendation is a rule: the condition, the severity and what to do.
    $advice = @(
        if ($disks.Health -contains 'Unhealthy') { 'Critical: failing disk. Copy the data before any test.' }
        if ($memory.UsedPct -ge 90) { 'High: memory at its limit. Check what is open before blaming the disk.' }
        if ($memory.EffectiveMTs -lt $memory.RatedMTs) { 'Informational: memory below its rated speed.' }
    )

    [pscustomobject]@{ Disks = $disks; Memory = $memory; Advice = $advice }
}
