@echo off
setlocal
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
  echo Создаю виртуальное окружение...
  python -m venv .venv
  if errorlevel 1 goto :fail
)

".venv\Scripts\python.exe" -m pip install -q -r requirements.txt
if errorlevel 1 goto :fail
".venv\Scripts\python.exe" -m pip install -q brotli cryptography pillow platformdirs "requests[socks]" tomli-w
if errorlevel 1 goto :fail
if exist "..\hh-applicant-tool\pyproject.toml" ".venv\Scripts\python.exe" -m pip install -q --no-deps "..\hh-applicant-tool"

if not exist ".env" copy ".env.example" ".env" >nul

set PYTHONPATH=%~dp0src
".venv\Scripts\python.exe" -m otklik.main
goto :eof

:fail
echo Не удалось запустить Отклик.
pause
exit /b 1
