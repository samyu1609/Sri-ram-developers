param(
  [int] $BackendPort = 8000,
  [int] $FrontendPort = 5174
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$frontend = Join-Path $root 'frontend'
$qaDir = Join-Path $root 'backend\qa\phase23'
$dbPath = Join-Path $qaDir 'phase23_full.sqlite3'
$credentialsPath = Join-Path $qaDir 'QA_CREDENTIALS_full.csv'
$pidPath = Join-Path $qaDir 'local-demo-processes.json'
$backendOut = Join-Path $qaDir 'local-demo-backend.log'
$backendErr = Join-Path $qaDir 'local-demo-backend-error.log'
$frontendOut = Join-Path $qaDir 'local-demo-frontend.log'
$frontendErr = Join-Path $qaDir 'local-demo-frontend-error.log'

function Test-LocalPort([int] $Port) {
  $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
  try {
    $listener.Start()
    return $false
  } catch { return $true }
  finally { $listener.Stop() }
}

function Wait-Http([string] $Url, [int] $TimeoutSeconds) {
  $until = [DateTime]::UtcNow.AddSeconds($TimeoutSeconds)
  while ([DateTime]::UtcNow -lt $until) {
    try {
      $response = Invoke-WebRequest -Uri $Url -TimeoutSec 3
      if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500) { return $true }
    } catch { Start-Sleep -Milliseconds 500 }
  }
  return $false
}

if (Test-LocalPort $BackendPort) {
  throw "Backend port $BackendPort is unavailable. Stop the service using it or pass -BackendPort with a free loopback port."
}
if (Test-LocalPort $FrontendPort) { throw "Frontend port $FrontendPort is unavailable. Stop the service using it or pass -FrontendPort with a free loopback port." }

$python = Get-Command python -ErrorAction SilentlyContinue
$node = Get-Command node.exe -ErrorAction SilentlyContinue
$runtimePython = Join-Path $root 'backend\.venv\Scripts\python.exe'
$npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $npm -and $node) {
  $npmCandidate = Join-Path (Split-Path $node.Source -Parent) 'npm.cmd'
  if (Test-Path $npmCandidate) { $npm = [pscustomobject]@{ Source = $npmCandidate } }
}
if (-not $python) { throw 'Python was not found. Install Python 3.11+ and rerun this script.' }
if (-not $node -or -not $npm) { throw 'Node.js and npm were not found. Install Node.js 18+ and rerun this script.' }

Push-Location $root
try {
  if (-not (Test-Path $runtimePython)) {
    Write-Host 'Creating the project-local Python environment…'
    & $python.Source -m venv (Join-Path $root 'backend\.venv')
    if ($LASTEXITCODE -ne 0) { throw 'Could not create backend\.venv.' }
  }

  & $runtimePython -c 'import fastapi, sqlalchemy, uvicorn'
  if ($LASTEXITCODE -ne 0) {
    Write-Host 'Installing backend requirements…'
    & $runtimePython -m pip install -r (Join-Path $root 'backend\requirements.txt')
    if ($LASTEXITCODE -ne 0) { throw 'Backend dependency installation failed.' }
  }

  if (-not (Test-Path $dbPath)) {
    Write-Host 'Creating the isolated demo database (32 Leaders × 128 Members); first run may take several minutes…'
    & $runtimePython -m backend.scripts.phase23_qa.seed --scenario full
    if ($LASTEXITCODE -ne 0) { throw 'QA database creation failed.' }
  }
  if (-not (Test-Path $credentialsPath)) { throw 'The QA database has no matching QA_CREDENTIALS_full.csv file.' }

  if (-not (Test-Path (Join-Path $frontend 'node_modules\vite\bin\vite.js'))) {
    Write-Host 'Installing frontend dependencies…'
    Push-Location $frontend
    try { & $npm.Source ci; if ($LASTEXITCODE -ne 0) { throw 'Frontend dependency installation failed.' } }
    finally { Pop-Location }
  }

  $env:FRONTEND_BASE_URL = "http://127.0.0.1:$FrontendPort"
  $backendProcess = Start-Process -FilePath $runtimePython `
    -ArgumentList @('-m', 'backend.scripts.phase23_qa.serve_qa', '--scenario', 'full', '--port', "$BackendPort") `
    -WorkingDirectory $root -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput $backendOut -RedirectStandardError $backendErr

  if (-not (Wait-Http "http://127.0.0.1:$BackendPort/api/v1/health" 60)) {
    Stop-Process -Id $backendProcess.Id -Force -ErrorAction SilentlyContinue
    $detail = if (Test-Path $backendErr) { Get-Content $backendErr -Tail 20 } else { 'No backend error log was created.' }
    throw "Backend did not become healthy. $detail"
  }

  $env:VITE_API_PROXY_TARGET = "http://127.0.0.1:$BackendPort"
  $frontendProcess = Start-Process -FilePath $node.Source `
    -ArgumentList @((Join-Path $frontend 'node_modules\vite\bin\vite.js'), '--host', '127.0.0.1', '--port', "$FrontendPort", '--strictPort') `
    -WorkingDirectory $frontend -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput $frontendOut -RedirectStandardError $frontendErr

  if (-not (Wait-Http "http://127.0.0.1:$FrontendPort/auth/login" 60)) {
    Stop-Process -Id $frontendProcess.Id -Force -ErrorAction SilentlyContinue
    Stop-Process -Id $backendProcess.Id -Force -ErrorAction SilentlyContinue
    $detail = if (Test-Path $frontendErr) { Get-Content $frontendErr -Tail 20 } else { 'No frontend error log was created.' }
    throw "Frontend did not become ready. $detail"
  }

  @(
    [pscustomobject]@{ Id = $backendProcess.Id; Name = 'python'; StartedAt = $backendProcess.StartTime.ToUniversalTime().ToString('o') },
    [pscustomobject]@{ Id = $frontendProcess.Id; Name = 'node'; StartedAt = $frontendProcess.StartTime.ToUniversalTime().ToString('o') }
  ) | ConvertTo-Json | Set-Content -LiteralPath $pidPath -Encoding utf8

  Remove-Item Env:VITE_API_PROXY_TARGET -ErrorAction SilentlyContinue
  Remove-Item Env:FRONTEND_BASE_URL -ErrorAction SilentlyContinue

  Write-Host ''
  Write-Host 'Sri Ram City QA demo is ready:' -ForegroundColor Green
  Write-Host "  Frontend:  http://127.0.0.1:$FrontendPort/auth/login"
  Write-Host "  API docs:  http://127.0.0.1:$BackendPort/docs"
  Write-Host "  Health:    http://127.0.0.1:$BackendPort/api/v1/health"
  Write-Host "  Demo IDs:  $credentialsPath"
  Write-Host 'QA only: this uses an isolated synthetic SQLite database, never a production database.' -ForegroundColor Yellow
} finally {
  Pop-Location
}
