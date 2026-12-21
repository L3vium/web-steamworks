@echo off
rem Double-click to push the game build in the "content" folder to Steam (SteamPipe).
rem Settings come from build_config.json (written by the Steamworks Release Kit extension, or edit it by hand).
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0push_build.ps1"
echo.
pause
