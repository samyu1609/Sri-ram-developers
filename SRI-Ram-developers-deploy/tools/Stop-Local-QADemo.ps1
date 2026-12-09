$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$qaDir = Join-Path $root 'backend\qa\phase23'
$pidPath = Join-Path $qaDir 'local-demo-processes.json'
if (-not (Test-Path $pidPath)) { Write-Host 'No demo process record found.'; exit 0 }

$entries = @(Get-Content -LiteralPath $pidPath -Raw | ConvertFrom-Json)
foreach ($entry in $entries) {
  $process = Get-Process -Id ([int]$entry.Id) -ErrorAction SilentlyContinue
  if (-not $process -or $process.ProcessName -ne $entry.Name) { continue }
  $expected = [DateTime]::Parse($entry.StartedAt).ToUniversalTime()
  if ([Math]::Abs(($process.StartTime.ToUniversalTime() - $expected).TotalSeconds) -lt 2) {
    Stop-Process -Id $process.Id -ErrorAction SilentlyContinue
    Write-Host "Stopped $($entry.Name) demo process ($($entry.Id))."
  }
}
Remove-Item -LiteralPath $pidPath -Force
