@echo off
rem Starts Agent Studio with a double-click. The other way is "npm start" in this folder.
title Agent Studio
cd /d "%~dp0"
if not exist "scripts\start.mjs" goto packed
where node >nul 2>nul || goto nonode
node scripts\start.mjs %*
if errorlevel 1 pause
exit /b

:packed
echo Please unpack the whole zip file first, and then start this file in the unpacked folder.
pause
exit /b 1

:nonode
echo Agent Studio needs Node.js 24 or newer, and it is not on this computer yet.
echo.
echo Its page opens when you press a key. Install it, and then start this file again.
pause
start "" https://nodejs.org/en/download
exit /b 1
