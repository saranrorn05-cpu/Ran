# Local Windows development launcher. Does not reset or seed the database.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (!(Test-Path '.env')) {
    Copy-Item '.env.example' '.env'
    Write-Host 'Created .env. Set your MYSQL_* values and AUTH_SECRET, then run this script again.'
    exit 1
}
$python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
if (!(Test-Path $python)) {
    py -3.13 -m venv .venv
    if ($LASTEXITCODE -ne 0) { throw 'Could not create virtual environment. Install Python 3.13 or check the py launcher.' }
}
& $python -m pip install -r requirements.txt
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed. See the pip error above.' }
& $python scripts/check_local_mysql.py
if ($LASTEXITCODE -ne 0) { throw 'Resolve the database issue above before starting the site.' }
& $python -m uvicorn app:app --host 127.0.0.1 --port 8001
