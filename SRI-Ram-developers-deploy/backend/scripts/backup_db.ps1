param(
    [string]$DbName = "sriramcity_db",
    [string]$PgUser = "postgres",
    [string]$BackupDir = "$PSScriptRoot\..\backups",
    [int]$RetentionDays = 14
)

$ErrorActionPreference = "Stop"
if (!(Test-Path $BackupDir)) { New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null }

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$outFile = Join-Path $BackupDir "${DbName}_${stamp}.sql"
$pgDump = "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe"
if (!(Test-Path $pgDump)) { $pgDump = "pg_dump" }

try {
    & $pgDump -U $PgUser -h localhost -d $DbName -F p -f $outFile
    if ($LASTEXITCODE -ne 0) { throw "pg_dump exited with code $LASTEXITCODE" }
    Get-ChildItem $BackupDir -Filter "${DbName}_*.sql" | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$RetentionDays) } | Remove-Item -Force
    Write-Output "BACKUP_OK: $outFile"
} catch {
    Write-Error "BACKUP_FAILED: $_"
    exit 1
}
