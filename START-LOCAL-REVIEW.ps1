$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function New-LocalSecret {
    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return [System.BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw 'Docker Desktop is required. Start Docker Desktop and run this command again.'
}
docker info --format '{{.ServerVersion}}'
if ($LASTEXITCODE -ne 0) { throw 'Start Docker Desktop and wait until the engine is running.' }

$envFile = Join-Path $PSScriptRoot '.env.local-review'
if (-not (Test-Path $envFile)) {
    @(
        "KC_REVIEW_DB_PASSWORD=$(New-LocalSecret)"
        "KC_REVIEW_ROOT_PASSWORD=$(New-LocalSecret)"
        "KC_REVIEW_AUTH_SECRET=$(New-LocalSecret)"
    ) | Set-Content -LiteralPath $envFile -Encoding ascii
}
$compose = @('compose', '--env-file', $envFile, '-p', 'kc-stor-local-review', '-f', 'compose.local-review.yml')
docker @compose up -d --build
if ($LASTEXITCODE -ne 0) { throw 'The review stack did not start. Check the Docker error above.' }

$origin = 'http://127.0.0.1:8013'
$deadline = (Get-Date).AddMinutes(2)
$ready = $false
do {
    try { $ready = (Invoke-RestMethod -Uri "$origin/api/health" -TimeoutSec 4).status -eq 'online' }
    catch { $ready = $false }
    if (-not $ready) { Start-Sleep -Seconds 2 }
} until ($ready -or (Get-Date) -ge $deadline)
if (-not $ready) {
    docker @compose logs --tail=25 app
    throw 'The application did not report a ready MySQL database. See the log above.'
}

docker @compose exec app python -m database.local_review_seed
if ($LASTEXITCODE -ne 0) { throw 'Account setup did not complete. Restart this script to try again.' }
Start-Process "$origin/login"
