<#
.SYNOPSIS
Starts the self-hosted Supabase stack with NGInternet overrides.
#>
$ErrorActionPreference = 'Stop'

$OverrideDir = Split-Path -Parent $PSScriptRoot
$RepoRoot = Split-Path -Parent (Split-Path -Parent $OverrideDir)
$BaseCompose = Join-Path $RepoRoot 'infra/supabase/docker/docker-compose.yml'
$OverrideCompose = Join-Path $OverrideDir 'docker-compose.override.yml'
$EnvFile = Join-Path $OverrideDir '.env'

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw 'Docker CLI was not found in PATH. Install Docker Desktop (with WSL2 backend) and start it first.'
}

if (-not (Test-Path $BaseCompose)) {
  throw "Missing $BaseCompose. Run: git submodule update --init --recursive"
}

if (-not (Test-Path $EnvFile)) {
  & (Join-Path $PSScriptRoot 'init-env.ps1')
}

docker compose `
  --env-file $EnvFile `
  -f $BaseCompose `
  -f $OverrideCompose `
  up -d

if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

Write-Host 'Supabase stack is starting. Check status with: docker compose -p supabase ps'
