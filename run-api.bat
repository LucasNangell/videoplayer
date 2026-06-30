@echo off
cd /d "%~dp0"
title API porta 4000
if exist custom_env.bat call custom_env.bat
set NODE_ENV=production
set HOST=0.0.0.0
set PORT=4000
set DB_PATH=%CD%\apps\api\data\app.db
if not defined REINDEX_ON_START set REINDEX_ON_START=true
if not defined MEDIA_ROOT set MEDIA_ROOT=%CD%\media
echo API iniciando...
echo MEDIA_ROOT=%MEDIA_ROOT%
node apps\api\dist\index.js
echo.
echo API terminou codigo %ERRORLEVEL%
pause
