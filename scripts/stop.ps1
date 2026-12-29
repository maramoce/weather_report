# Stop only the processes that start.ps1 recorded (and their children).
$ErrorActionPreference = 'Stop'
$state = Join-Path (Split-Path -Parent $PSScriptRoot) '.tmp\run\processes.json'
if (-not (Test-Path $state)) { Write-Host 'Nothing to stop.'; return }
foreach ($entry in (Get-Content $state -Raw | ConvertFrom-Json)) {
    $process = Get-Process -Id $entry.id -ErrorAction SilentlyContinue
    # A reused process id has a different start time: leave that process alone.
    if ($process -and $process.StartTime.ToFileTimeUtc() -eq $entry.started) {
        taskkill /PID $entry.id /T /F | Out-Null
    }
}
Remove-Item $state
Write-Host 'Stopped.'
