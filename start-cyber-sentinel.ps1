param(
    [ValidateSet("start", "stop", "status")]
    [string]$Action = "start"
)

$ErrorActionPreference = "Continue"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "backend"
$EnvFile = Join-Path $BackendDir ".env.pentest"
$WslDistro = "Ubuntu-24.04"
$WslFrontendDir = "/home/adhavan/projects/complete-screen-suite"
$WslNodeBin = "/home/adhavan/.nvm/versions/node/v24.23.0/bin"
$WslSpiderFootDir = "/home/adhavan/spiderfoot"
$ApiPort = 8001
$WebPort = 3000
$OsintPort = 5001

function Test-PortOpen {
    param([int]$Port)
    try {
        $client = New-Object System.Net.Sockets.TcpClient
        $iar = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
        $wait = $iar.AsyncWaitHandle.WaitOne(400, $false)
        if ($wait -and $client.Connected) {
            $client.Close()
            return $true
        }
        $client.Close()
    } catch {}
    return $false
}

function Write-Banner {
    Write-Host ""
    Write-Host "  ================================================" -ForegroundColor DarkCyan
    Write-Host "   CYBER SENTINEL AI  |  Investigation Workbench" -ForegroundColor Cyan
    Write-Host "  ================================================" -ForegroundColor DarkCyan
    Write-Host "   Backend API : http://127.0.0.1:$ApiPort (cyber_sentinel_test)"
    Write-Host "   Web Portal  : http://127.0.0.1:$WebPort"
    Write-Host "   OSINT Engine: http://127.0.0.1:$OsintPort (SpiderFoot local)"
    Write-Host "  ------------------------------------------------" -ForegroundColor DarkCyan
}

function Show-Status {
    Write-Banner
    $dockerOk = $false
    try { docker info *> $null; if ($LASTEXITCODE -eq 0) { $dockerOk = $true } } catch {}
    Write-Host ("   [Docker]     " + ($(if ($dockerOk) { "RUNNING" } else { "STOPPED" }))) -ForegroundColor ($(if ($dockerOk) { "Green" } else { "Yellow" }))
    Write-Host ("   [Backend]    " + ($(if (Test-PortOpen $ApiPort) { "RUNNING (:$ApiPort)" } else { "STOPPED" }))) -ForegroundColor ($(if (Test-PortOpen $ApiPort) { "Green" } else { "Yellow" }))
    Write-Host ("   [Frontend]   " + ($(if (Test-PortOpen $WebPort) { "RUNNING (:$WebPort)" } else { "STOPPED" }))) -ForegroundColor ($(if (Test-PortOpen $WebPort) { "Green" } else { "Yellow" }))
    Write-Host ("   [SpiderFoot] " + ($(if (Test-PortOpen $OsintPort) { "RUNNING (:$OsintPort)" } else { "STOPPED" }))) -ForegroundColor ($(if (Test-PortOpen $OsintPort) { "Green" } else { "Yellow" }))
    Write-Host ""
}

if ($Action -eq "status") {
    Show-Status
    exit 0
}

if ($Action -eq "stop") {
    Write-Banner
    Write-Host "  Stopping Cyber Sentinel services..." -ForegroundColor Yellow

    # Stop FastAPI (port 8001)
    Get-NetTCPConnection -LocalPort $ApiPort -State Listen -ErrorAction SilentlyContinue | ForEach-Object {
        Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue
    }
    # Stop Vite & SpiderFoot inside WSL
    wsl -d $WslDistro -- bash -c "pkill -f 'vite.*3000' 2>/dev/null || true; pkill -f 'sf.py -l 127.0.0.1:5001' 2>/dev/null || true" | Out-Null
    Write-Host "  [OK] Backend, Frontend, and SpiderFoot stopped." -ForegroundColor Green
    Write-Host "  (Docker containers left untouched.)" -ForegroundColor DarkGray
    Write-Host ""
    exit 0
}

# ---- START ----
Write-Banner

# 1. Docker Desktop
$dockerReady = $false
try { docker info *> $null; if ($LASTEXITCODE -eq 0) { $dockerReady = $true } } catch {}
if (-not $dockerReady) {
    Write-Host "  [1/4] Starting Docker Desktop..." -ForegroundColor Cyan
    $dockerExe = "C:\Program Files\Docker\Docker\Docker Desktop.exe"
    if (Test-Path $dockerExe) {
        Start-Process -FilePath $dockerExe | Out-Null
        for ($i = 0; $i -lt 45; $i++) {
            Start-Sleep -Seconds 2
            docker info *> $null
            if ($LASTEXITCODE -eq 0) { $dockerReady = $true; break }
        }
    }
}
if ($dockerReady) {
    Write-Host "  [1/4] Docker Engine: READY" -ForegroundColor Green
    # Start existing compose containers if stopped
    $composeFile = Join-Path $RootDir "docker-compose.yml"
    if (Test-Path $composeFile) {
        docker compose -f $composeFile start *> $null
    }
} else {
    Write-Host "  [1/4] Docker Engine: NOT READY (continuing — start Docker Desktop if DB fails)" -ForegroundColor Yellow
}

# 2. SpiderFoot OSINT (WSL 127.0.0.1:5001)
if (Test-PortOpen $OsintPort) {
    Write-Host "  [2/4] SpiderFoot OSINT: already running on :$OsintPort" -ForegroundColor Green
} else {
    Write-Host "  [2/4] Starting SpiderFoot OSINT on 127.0.0.1:$OsintPort..." -ForegroundColor Cyan
    wsl -d $WslDistro --cd $WslSpiderFootDir -- sh -c "setsid -f /home/adhavan/spiderfoot/.venv/bin/python3 ./sf.py -l 127.0.0.1:$OsintPort >/tmp/csai-spiderfoot.log 2>&1 </dev/null" | Out-Null
}

# 3. FastAPI Backend (Windows 127.0.0.1:8001, cyber_sentinel_test)
if (Test-PortOpen $ApiPort) {
    Write-Host "  [3/4] FastAPI Backend: already running on :$ApiPort" -ForegroundColor Green
} else {
    if (-not (Test-Path $EnvFile)) {
        Write-Host "  [3/4] ERROR: $EnvFile not found!" -ForegroundColor Red
        exit 1
    }
    Write-Host "  [3/4] Starting FastAPI Backend on 127.0.0.1:$ApiPort..." -ForegroundColor Cyan
    $apiCmd = "Set-Location '$BackendDir'; Get-Content '$EnvFile' | ForEach-Object { if (`$_ -match '^([^=]+)=(.*)$') { [Environment]::SetEnvironmentVariable(`$matches[1], `$matches[2], 'Process') } }; .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port $ApiPort --no-use-colors"
    Start-Process -WindowStyle Minimized -FilePath "powershell.exe" -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", $apiCmd) | Out-Null
}

# 4. Frontend Vite (WSL Node v24.23.0, port 3000)
if (Test-PortOpen $WebPort) {
    Write-Host "  [4/4] Frontend Web Portal: already running on :$WebPort" -ForegroundColor Green
} else {
    Write-Host "  [4/4] Starting Frontend Web Portal on :$WebPort..." -ForegroundColor Cyan
    wsl -d $WslDistro --cd $WslFrontendDir -- sh -c "setsid -f env PATH=${WslNodeBin}:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin VITE_API_BASE_URL=http://127.0.0.1:$ApiPort npm run dev -- --host 0.0.0.0 --port $WebPort >/tmp/csai-vite.log 2>&1 </dev/null" | Out-Null
}

# Wait until Backend & Frontend respond
Write-Host ""
Write-Host "  Waiting for services to come online..." -ForegroundColor DarkGray
$apiUp = $false
$webUp = $false
for ($i = 0; $i -lt 30; $i++) {
    if (-not $apiUp) {
        try {
            $r = Invoke-WebRequest -Uri "http://127.0.0.1:$ApiPort/api/v1/health" -TimeoutSec 2 -UseBasicParsing
            if ($r.StatusCode -eq 200) { $apiUp = $true }
        } catch {}
    }
    if (-not $webUp) {
        try {
            $r = Invoke-WebRequest -Uri "http://127.0.0.1:$WebPort/" -TimeoutSec 2 -UseBasicParsing
            if ($r.StatusCode -eq 200) { $webUp = $true }
        } catch {}
    }
    if ($apiUp -and $webUp) { break }
    Start-Sleep -Seconds 1
}

Show-Status

if ($webUp) {
    Write-Host "  Opening browser at http://127.0.0.1:$WebPort ..." -ForegroundColor Cyan
    Start-Process "http://127.0.0.1:$WebPort" | Out-Null
}
Write-Host "  Tip: Run '.\csai stop' to shut down or '.\csai status' to check." -ForegroundColor DarkGray
Write-Host ""
