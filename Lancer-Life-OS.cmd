@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Installez Node.js pour utiliser le lanceur local.
 pause
 exit /b 1
)
node scripts\serve.mjs --open
pause
