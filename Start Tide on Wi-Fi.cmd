@echo off
cd /d "%~dp0"
echo Other devices must be on the same Wi-Fi. Open the address shown below on them.
echo Anyone on this Wi-Fi can use Tide while this window is open.
node --no-warnings server.mjs --lan
pause
