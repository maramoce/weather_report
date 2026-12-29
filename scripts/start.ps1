<#
Start the Weather Report API and web app on this computer (127.0.0.1 only).
  .\scripts\start.ps1              first run installs anything missing
  .\scripts\start.ps1 -ApiPort 8780 -WebPort 4180
  .\scripts\stop.ps1
#>
param([int]$ApiPort = 8000, [int]$WebPort = 4173, [switch]$NoBuild)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$web = Join-Path $root 'frontend'
$run = Join-Path $root '.tmp\run'
$state = Join-Path $run 'processes.json'
$python = Join-Path $root '.venv\Scripts\python.exe'

function Assert-LastExit($what) { if ($LASTEXITCODE -ne 0) { throw "$what failed (exit $LASTEXITCODE)" } }

if (Test-Path $state) { throw 'The app looks like it is already running. Run .\scripts\stop.ps1 first.' }
foreach ($port in $ApiPort, $WebPort) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
        throw "Port $port is already in use. Choose another with -ApiPort / -WebPort."
    }
}
New-Item -ItemType Directory -Force $run | Out-Null

if (-not (Test-Path $python)) {
    Write-Host 'Creating .venv and installing Python packages...'
    py -3.13 -m venv (Join-Path $root '.venv'); Assert-LastExit 'Creating the virtual environment'
    & $python -m pip install -r (Join-Path $root 'requirements.lock'); Assert-LastExit 'pip install'
}
Push-Location $web
try {
    if (-not (Test-Path 'node_modules\vite')) {
        Write-Host 'Installing frontend packages...'
        npm ci; Assert-LastExit 'npm ci'
    }
    $env:VITE_API_BASE_URL = "http://127.0.0.1:$ApiPort"
    if (-not $NoBuild) { npm run build; Assert-LastExit 'Frontend build' }
} finally { Pop-Location }

$env:WEATHER_CORS_ORIGINS = "http://127.0.0.1:$WebPort"
$env:PYTHONUTF8 = '1'
$api = Start-Process $python -WorkingDirectory $root -WindowStyle Hidden -PassThru `
    -ArgumentList '-m', 'uvicorn', 'api:app', '--host', '127.0.0.1', '--port', $ApiPort `
    -RedirectStandardOutput (Join-Path $run 'api.out.log') -RedirectStandardError (Join-Path $run 'api.err.log')
$site = Start-Process (Get-Command node).Source -WorkingDirectory $web -WindowStyle Hidden -PassThru `
    -ArgumentList 'node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', $WebPort, '--strictPort' `
    -RedirectStandardOutput (Join-Path $run 'web.out.log') -RedirectStandardError (Join-Path $run 'web.err.log')

@($api, $site) | ForEach-Object { @{ id = $_.Id; started = $_.StartTime.ToFileTimeUtc() } } |
    ConvertTo-Json | Set-Content $state -Encoding utf8

foreach ($url in "http://127.0.0.1:$ApiPort/provinces", "http://127.0.0.1:$WebPort/") {
    $deadline = (Get-Date).AddSeconds(90)
    while ($true) {
        try { Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 5 | Out-Null; break }
        catch {
            if ((Get-Date) -gt $deadline -or $api.HasExited -or $site.HasExited) {
                & (Join-Path $PSScriptRoot 'stop.ps1')
                throw "Nothing answered at $url. See the logs in $run."
            }
            Start-Sleep -Milliseconds 300
        }
    }
}
Write-Host "Web app: http://127.0.0.1:$WebPort"
Write-Host "API:     http://127.0.0.1:$ApiPort/docs"
Write-Host 'Stop with .\scripts\stop.ps1'
