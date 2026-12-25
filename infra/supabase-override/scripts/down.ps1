<#
.SYNOPSIS
Stops the self-hosted Supabase stack while preserving database volumes.
#>
$ErrorActionPreference = 'Stop'

$OverrideDir = Split-Path -Parent $PSScriptRoot
$RepoRoot = Split-Path -Parent (Split-Path -Parent $OverrideDir)
$BaseCompose = Join-Path $RepoRoot 'infra/supabase/docker/docker-compose.yml'
$OverrideCompose = Join-Path $OverrideDir 'docker-compose.override.yml'
$EnvFile = Join-Path $OverrideDir '.env'

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw 'Docker CLI was not found in PATH.'
}

docker compose `
  --env-file $EnvFile `
  -f $BaseCompose `
  -f $OverrideCompose `
  down

exit $LASTEXITCODE
