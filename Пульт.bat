@echo off
chcp 65001 >nul
rem Двойной щелчок включает «Пульт». Закроете это окно, и он выключится.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
if exist node_modules goto run
call npm install
if errorlevel 1 goto noinstall
:run
call npm start -- %*
if errorlevel 1 goto failed
exit /b 0
:nonode
echo Нужен Node.js 22 или новее: https://nodejs.org
goto stay
:noinstall
echo Не получилось скачать то, что нужно «Пульту». Проверьте интернет.
goto stay
:failed
echo «Пульт» не запустился, причина выше.
:stay
pause
exit /b 1
