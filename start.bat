@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

if "%PORT%"=="" set "PORT=3000"

where node >nul 2>&1
if errorlevel 1 (
    echo [FEHLER] Node.js wurde nicht gefunden!
    echo Bitte installiere Node.js ^(Version 18 oder neuer^) von https://nodejs.org/
    echo und starte diese Datei danach erneut.
    echo.
    pause
    exit /b 1
)

if not exist "node_modules\" (
    echo Installiere Abhängigkeiten ^(npm install^)...
    call npm install
    if errorlevel 1 (
        echo.
        echo [FEHLER] npm install ist fehlgeschlagen.
        pause
        exit /b 1
    )
)

echo Starte D^&D Lite Couch-RPG Server auf Port %PORT%...
echo Der gemeinsame Bildschirm öffnet sich in ca. 2 Sekunden im Browser.
echo Schließe dieses Fenster ^(oder drücke Strg+C^), um den Server zu beenden.
echo.

start "" /b cmd /c "ping -n 3 127.0.0.1 >nul && start http://localhost:%PORT%/screen"

node src/server.js
if errorlevel 1 (
    echo.
    echo [FEHLER] Der Server wurde mit einem Fehler beendet.
    pause
    exit /b 1
)

endlocal
