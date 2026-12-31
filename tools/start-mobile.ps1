[CmdletBinding()]
param(
    [int]$ApiPort = 8000
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$mobileRoot = Join-Path $projectRoot "mobile"

$lanIp = Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object {
        $_.IPAddress -notlike "127.*" -and
        $_.IPAddress -notlike "169.254.*" -and
        $_.PrefixOrigin -ne "WellKnown" -and
        $_.InterfaceAlias -match "Wi-Fi|Wireless|Ethernet"
    } |
    Sort-Object -Property InterfaceMetric, SkipAsSource |
    Select-Object -First 1 -ExpandProperty IPAddress

if (-not $lanIp) {
    throw "No usable LAN IPv4 address was found. Connect the computer and phone to the same Wi-Fi network."
}

$env:EXPO_PUBLIC_API_URL = "http://${lanIp}:$ApiPort/api/v1"
Write-Host "Using mobile API: $env:EXPO_PUBLIC_API_URL"
Write-Host "Starting Expo with LAN access..."

Push-Location $mobileRoot
try {
    & npx expo start --lan
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
