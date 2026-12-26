@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist "node_modules\express" (
  call npm ci
  if errorlevel 1 goto failed
)
node src/online.js
:failed
pause
