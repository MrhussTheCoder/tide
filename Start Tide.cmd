@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Tide needs Node.js 24 or newer. & pause & exit /b 1)
node --no-warnings server.mjs --open %*
pause
