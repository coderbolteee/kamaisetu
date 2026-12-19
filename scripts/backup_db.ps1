# KamaiSetu Database Backup Script (PowerShell)
# Usage: .\scripts\backup_db.ps1
# Creates a timestamped backup of the local SQLite database or runs pg_dump if DATABASE_URL is set.

$ErrorActionPreference = "Stop"
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$backupDir = Join-Path $PSScriptRoot "..\backups"
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null

$sqlitePath = Join-Path $PSScriptRoot "..\backend\kamaisetu_local.db"
if (Test-Path $sqlitePath) {
    $dest = Join-Path $backupDir "kamaisetu_local_$timestamp.db"
    Copy-Item -Path $sqlitePath -Destination $dest
    Write-Host "Local SQLite backup saved to $dest"
}

if ($env:DATABASE_URL) {
    $pgDest = Join-Path $backupDir "kamaisetu_pg_$timestamp.sql"
    pg_dump $env:DATABASE_URL > $pgDest
    Write-Host "Postgres backup saved to $pgDest"
} else {
    Write-Host "Tip: Set `$env:DATABASE_URL (Supabase Postgres connection string) to also export a SQL dump via pg_dump."
}
