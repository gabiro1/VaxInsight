[CmdletBinding()]
param(
    [string]$PostgresBin = "",
    [string]$PostgresData = "",
    [int]$ApiPort = 8000,
    [switch]$StartMobile,
    [switch]$Reload
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$python = Join-Path $projectRoot ".venv\Scripts\python.exe"

function Resolve-PostgresInstall {
    $candidates = @()
    $service = Get-CimInstance Win32_Service -Filter "Name LIKE 'postgresql%'" -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($service -and $service.PathName -match '"?([^"]*\\bin\\pg_ctl\.exe)"?') {
        $serviceBin = Split-Path -Parent $Matches[1]
        $serviceData = $null
        if ($service.PathName -match '-D\s+"?([^"]+)"?') {
            $serviceData = $Matches[1].Trim()
        }
        $candidates += [pscustomobject]@{ Bin = $serviceBin; Data = $serviceData }
    }

    $pgRoot = "C:\Program Files\PostgreSQL"
    if (Test-Path -LiteralPath $pgRoot) {
        $installed = Get-ChildItem -LiteralPath $pgRoot -Directory -ErrorAction SilentlyContinue |
            Sort-Object { [int]($_.Name -replace '\D','0') } -Descending
        foreach ($dir in $installed) {
            $candidates += [pscustomobject]@{
                Bin = (Join-Path $dir.FullName "bin")
                Data = (Join-Path $dir.FullName "data")
            }
        }
    }

    return $candidates
}

if (-not $PostgresBin -or -not $PostgresData) {
    $resolved = Resolve-PostgresInstall | Where-Object { $_.Bin -and (Test-Path -LiteralPath (Join-Path $_.Bin "pg_ctl.exe")) } | Select-Object -First 1
    if ($resolved) {
        if (-not $PostgresBin) { $PostgresBin = $resolved.Bin }
        if (-not $PostgresData -and $resolved.Data) { $PostgresData = $resolved.Data }
    }
}
if (-not $PostgresBin) { $PostgresBin = "C:\Program Files\PostgreSQL\18\bin" }
if (-not $PostgresData) { $PostgresData = "C:\Program Files\PostgreSQL\18\data" }

$pgCtl = Join-Path $PostgresBin "pg_ctl.exe"

if (-not (Test-Path -LiteralPath $python)) {
    throw "The project virtual environment was not found at $python. Create it before starting the local stack."
}

Set-Location -LiteralPath $projectRoot

$pgListening = @(Get-NetTCPConnection -LocalPort 5432 -State Listen -ErrorAction SilentlyContinue).Count -gt 0
$pgRunning = $pgListening
if (-not $pgRunning -and (Test-Path -LiteralPath $pgCtl) -and (Test-Path -LiteralPath $PostgresData)) {
    $pgStatus = (& $pgCtl status -D $PostgresData 2>&1 | Out-String).Trim()
    $pgRunning = $pgStatus -match "server is running"
}
if (-not $pgRunning) {
    if (-not (Test-Path -LiteralPath $pgCtl)) {
        throw "PostgreSQL is not running and pg_ctl.exe was not found at $pgCtl. Pass -PostgresBin with the installed PostgreSQL bin directory."
    }
    if (-not (Test-Path -LiteralPath $PostgresData)) {
        throw "PostgreSQL is not running and the data directory was not found at $PostgresData. Pass -PostgresData with the local cluster directory."
    }
    $logPath = Join-Path $env:TEMP ("vaxinfo-postgres-{0}.log" -f (Get-Date -Format "yyyyMMdd-HHmmss"))
    Write-Host "Starting PostgreSQL..."
    & $pgCtl start -D $PostgresData -l $logPath -w
    if ($LASTEXITCODE -ne 0) {
        throw "PostgreSQL could not be started. Check $logPath."
    }
} else {
    Write-Host "PostgreSQL is already running."
}

Write-Host "Applying database migrations..."
& $python -m alembic upgrade head
if ($LASTEXITCODE -ne 0) {
    throw "Database migrations failed."
}

$existingApi = @(Get-NetTCPConnection -LocalPort $ApiPort -State Listen -ErrorAction SilentlyContinue)
$apiProcess = $null
$ownsApiProcess = $false

if ($existingApi.Count -gt 0) {
    Write-Host "VaxInfo API is already listening on port $ApiPort; reusing it."
} else {
    $apiArguments = @(
        "-m", "uvicorn", "app.main:app",
        "--app-dir", "backend",
        "--host", "0.0.0.0",
        "--port", "$ApiPort"
    )
    if ($Reload) { $apiArguments += "--reload" }

    Write-Host "Starting VaxInfo API at http://0.0.0.0:$ApiPort ..."
    $apiProcess = Start-Process `
        -FilePath $python `
        -ArgumentList $apiArguments `
        -WorkingDirectory $projectRoot `
        -PassThru `
        -WindowStyle Hidden
    $ownsApiProcess = $true
}

try {
    $apiReady = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        try {
            $health = Invoke-WebRequest `
                -UseBasicParsing `
                -Uri "http://127.0.0.1:$ApiPort/api/v1/health" `
                -TimeoutSec 2
            if ($health.StatusCode -eq 200) {
                $apiReady = $true
                break
            }
        } catch {
            Start-Sleep -Milliseconds 500
        }
    }
    if (-not $apiReady) {
        throw "The VaxInfo API did not become healthy on port $ApiPort."
    }

    if (-not $StartMobile) {
        if ($apiProcess) {
            Wait-Process -Id $apiProcess.Id
        } else {
            Write-Host "API is running. Press Ctrl+C in the API terminal to stop."
        }
        return
    }

    Write-Host "Starting Expo from the mobile project..."
    Push-Location (Join-Path $projectRoot "mobile")
    try {
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $projectRoot "tools\start-mobile.ps1") -ApiPort $ApiPort
    } finally {
        Pop-Location
    }
} finally {
    if ($ownsApiProcess -and $apiProcess -and -not $apiProcess.HasExited) {
        Write-Host "Stopping the API started by this command..."
        Stop-Process -Id $apiProcess.Id -Force -ErrorAction SilentlyContinue
    }
}
