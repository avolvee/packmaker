@echo off
title PackMaker Desktop
color 0B

echo ===================================================
echo       PACKMAKER - VERSION DESKTOP (ELECTRON)
echo ===================================================
echo.

cd /d "%~dp0"

:: 1. Verification de Python
python --version >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo [ERREUR] Python n'est pas detecte dans votre PATH.
    echo Veuillez installer Python ou verifier vos variables d'environnement.
    pause
    exit /b 1
)

:: 2. Verification de Node / Electron
echo [INFO] Lancement de l'application desktop...
cmd /c npm start

if %errorlevel% neq 0 (
    echo [INFO] Tentative alternative via electron...
    cmd /c npx electron .
)

pause
