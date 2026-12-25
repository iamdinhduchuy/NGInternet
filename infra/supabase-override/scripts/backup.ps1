<#
.SYNOPSIS
Creates a compressed PostgreSQL custom-format dump in backups/.
#>
$ErrorActionPreference = 'Stop'

$OverrideDir = Split-Path -Parent $PSScriptRoot
$RepoRoot = Split-Path -Parent (Split-Path -Parent $OverrideDir)
$BackupDir = Join-Path $RepoRoot 'backups'
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$outFile = Join-Path $BackupDir "nginternet-$timestamp.dump"
$containerTmp = "/tmp/nginternet-$timestamp.dump"

# Dump inside the container and copy via docker cp so PowerShell 5.1 text
# encoding never corrupts the binary custom-format archive.
docker exec supabase-db pg_dump -U postgres -d postgres -Fc -f $containerTmp
if ($LASTEXITCODE -ne 0) {
  throw 'pg_dump failed. Ensure container supabase-db is running.'
}

try {
  docker cp "supabase-db:$containerTmp" $outFile
  if ($LASTEXITCODE -ne 0) {
    throw 'docker cp failed while copying backup archive from supabase-db.'
  }
}
finally {
  docker exec supabase-db rm -f $containerTmp | Out-Null
}

Write-Host "Backup created: $outFile"
