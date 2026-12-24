$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (-not (Test-Path ".\.venv\Scripts\python.exe")) {
    Write-Host "Создаю виртуальное окружение..."
    python -m venv .venv
}

& ".\.venv\Scripts\python.exe" -m pip install -q -r requirements.txt
& ".\.venv\Scripts\python.exe" -m pip install -q brotli cryptography pillow platformdirs "requests[socks]" tomli-w
if (Test-Path "..\hh-applicant-tool\pyproject.toml") {
    & ".\.venv\Scripts\python.exe" -m pip install -q --no-deps "..\hh-applicant-tool"
}

if (-not (Test-Path ".\.env")) {
    Copy-Item ".\.env.example" ".\.env"
}

$env:PYTHONPATH = Join-Path $PSScriptRoot "src"
& ".\.venv\Scripts\python.exe" -m otklik.main
