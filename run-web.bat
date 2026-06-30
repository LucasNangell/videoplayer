@echo off
cd /d "%~dp0"
set WEBDIR=%CD%\apps\web\apps\web
if not exist "%WEBDIR%\server.js" set WEBDIR=%CD%\apps\web
cd /d "%WEBDIR%"
title WEB porta 3000
set NODE_ENV=production
set HOSTNAME=0.0.0.0
set PORT=3000
echo WEB iniciando em %CD%
echo URL http://10.1.1.73:3000/apogee
node server.js
echo.
echo WEB terminou codigo %ERRORLEVEL%
pause
