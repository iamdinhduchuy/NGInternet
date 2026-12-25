<#
.SYNOPSIS
Generates infra/supabase-override/.env from .env.example with random secrets
and valid HS256-signed ANON_KEY and SERVICE_ROLE_KEY JWTs.
Compatible with both Windows PowerShell 5.1 (.NET Framework) and PowerShell 7+.
#>
[CmdletBinding()]
param(
  [switch]$Force
)

$ErrorActionPreference = 'Stop'

$OverrideDir = Split-Path -Parent $PSScriptRoot
$TemplatePath = Join-Path $OverrideDir '.env.example'
$EnvPath = Join-Path $OverrideDir '.env'

if ((Test-Path $EnvPath) -and (-not $Force)) {
  Write-Host "Already exists: $EnvPath (pass -Force to regenerate)."
  exit 0
}

function Get-RandomBytes {
  param([int]$ByteCount)
  $bytes = New-Object byte[] $ByteCount
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  try {
    $rng.GetBytes($bytes)
  }
  finally {
    $rng.Dispose()
  }
  return ,$bytes
}

function New-RandomHex {
  param([int]$ByteCount)
  $bytes = Get-RandomBytes -ByteCount $ByteCount
  return ([System.BitConverter]::ToString($bytes) -replace '-', '').ToLowerInvariant()
}

function ConvertTo-Base64Url {
  param([byte[]]$Bytes)
  return [Convert]::ToBase64String($Bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
}

function New-RandomBase64Url {
  param([int]$ByteCount)
  $bytes = Get-RandomBytes -ByteCount $ByteCount
  return ConvertTo-Base64Url -Bytes $bytes
}

function New-SupabaseJwt {
  param(
    [string]$Role,
    [string]$Secret
  )
  $headerJson = '{"alg":"HS256","typ":"JWT"}'
  $iat = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
  $exp = $iat + (5 * 365 * 24 * 3600)
  $payloadJson = "{`"role`":`"$Role`",`"iss`":`"supabase`",`"iat`":$iat,`"exp`":$exp}"

  $headerB64 = ConvertTo-Base64Url ([System.Text.Encoding]::UTF8.GetBytes($headerJson))
  $payloadB64 = ConvertTo-Base64Url ([System.Text.Encoding]::UTF8.GetBytes($payloadJson))
  $signingInput = "$headerB64.$payloadB64"

  $keyBytes = [System.Text.Encoding]::UTF8.GetBytes($Secret)
  $hmac = New-Object System.Security.Cryptography.HMACSHA256 (,$keyBytes)
  try {
    $sigBytes = $hmac.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($signingInput))
  }
  finally {
    $hmac.Dispose()
  }
  $sigB64 = ConvertTo-Base64Url $sigBytes
  return "$signingInput.$sigB64"
}

$jwtSecret = New-RandomBase64Url -ByteCount 36
$anonKey = New-SupabaseJwt -Role 'anon' -Secret $jwtSecret
$serviceRoleKey = New-SupabaseJwt -Role 'service_role' -Secret $jwtSecret

$replacements = @{
  'POSTGRES_PASSWORD=replace-with-strong-postgres-password' = "POSTGRES_PASSWORD=$(New-RandomHex 20)"
  'JWT_SECRET=replace-with-at-least-32-char-random-jwt-secret' = "JWT_SECRET=$jwtSecret"
  'ANON_KEY=replace-with-signed-anon-jwt' = "ANON_KEY=$anonKey"
  'SERVICE_ROLE_KEY=replace-with-signed-service-role-jwt' = "SERVICE_ROLE_KEY=$serviceRoleKey"
  'DASHBOARD_PASSWORD=replace-with-strong-dashboard-password' = "DASHBOARD_PASSWORD=$(New-RandomHex 16)"
  'SECRET_KEY_BASE=replace-with-at-least-64-char-random-base64-secret' = "SECRET_KEY_BASE=$(New-RandomBase64Url 48)"
  'REALTIME_DB_ENC_KEY=replace16charhex' = "REALTIME_DB_ENC_KEY=$(New-RandomHex 8)"
  'VAULT_ENC_KEY=replace-with-exact-32-char-key!!' = "VAULT_ENC_KEY=$(New-RandomHex 16)"
  'PG_META_CRYPTO_KEY=replace-with-at-least-32-char-crypto-key' = "PG_META_CRYPTO_KEY=$(New-RandomBase64Url 24)"
  'LOGFLARE_PUBLIC_ACCESS_TOKEN=replace-with-logflare-public-token-32chars' = "LOGFLARE_PUBLIC_ACCESS_TOKEN=$(New-RandomHex 24)"
  'LOGFLARE_PRIVATE_ACCESS_TOKEN=replace-with-logflare-private-token-32chars' = "LOGFLARE_PRIVATE_ACCESS_TOKEN=$(New-RandomHex 24)"
  'S3_PROTOCOL_ACCESS_KEY_ID=replace-with-32-hex-chars-key-id' = "S3_PROTOCOL_ACCESS_KEY_ID=$(New-RandomHex 16)"
  'S3_PROTOCOL_ACCESS_KEY_SECRET=replace-with-64-hex-chars-secret-key' = "S3_PROTOCOL_ACCESS_KEY_SECRET=$(New-RandomHex 32)"
  'MINIO_ROOT_PASSWORD=replace-with-minio-password' = "MINIO_ROOT_PASSWORD=$(New-RandomHex 16)"
}

$content = Get-Content -Path $TemplatePath -Raw
foreach ($entry in $replacements.GetEnumerator()) {
  $content = $content.Replace($entry.Key, $entry.Value)
}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($EnvPath, $content, $utf8NoBom)
Write-Host "Generated $EnvPath with fresh local secrets and signed JWT keys."
