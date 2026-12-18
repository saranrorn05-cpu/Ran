@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Start the website with start-local.ps1 first to setup Python.
  pause
  exit /b 1
)
if not exist ".env" (
  echo Start the website with your existing MySQL configuration first.
  pause
  exit /b 1
)
".venv\Scripts\python.exe" database\seed.py --restore-food-menu
if errorlevel 1 goto failed
choice /m "Restore missing and hidden original food menu records without resetting MySQL"
if errorlevel 2 exit /b 0
".venv\Scripts\python.exe" database\seed.py --restore-food-menu --apply
if errorlevel 1 goto failed
echo Refresh the store page to see the restored menu.
pause
exit /b 0
:failed
echo Menu restoration did not finish. Do not run a database reset.
pause
exit /b 1
