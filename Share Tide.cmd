@echo off
cd /d "%~dp0"
echo This makes a temporary link to Tide that works from anywhere. It appears below after "Anywhere".
echo Anyone with the full link can use Tide while this window is open. The link changes each time.
echo Visitors reach this computer through Cloudflare. Close this window to end it.
node --no-warnings server.mjs --share
pause
