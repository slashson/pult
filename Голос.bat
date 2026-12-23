@echo off
chcp 65001 >nul
rem Двойной щелчок: ключ Fish Audio для голоса диктора. Ключ остаётся на этом компьютере.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
node tools\voice.js
goto stay
:nonode
echo Нужен Node.js 22 или новее: https://nodejs.org
:stay
pause
