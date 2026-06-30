@echo off
cd /d "%~dp0"
title VideoPlayer PM2
echo Pasta: %CD%
echo.
if exist custom_env.bat call custom_env.bat
if not exist ecosystem.config.js (
  echo ERRO: falta ecosystem.config.js nesta pasta
  goto fim
)
if not exist apps\api\dist\index.js (
  echo ERRO: falta apps\api\dist\index.js
  goto fim
)
set WEBDIR=%CD%\apps\web\apps\web
if not exist "%WEBDIR%\server.js" set WEBDIR=%CD%\apps\web
if not exist "%WEBDIR%\server.js" (
  echo ERRO: falta server.js do Next standalone
  goto fim
)
where node >nul 2>&1
if errorlevel 1 (
  echo ERRO: Node.js nao instalado ou fora do PATH
  goto fim
)
where pm2 >nul 2>&1
if errorlevel 1 (
  echo ERRO: PM2 nao instalado. Execute: npm install -g pm2
  goto fim
)
if not defined MEDIA_ROOT set MEDIA_ROOT=%CD%\media
if not exist "%MEDIA_ROOT%" (
  echo ERRO: pasta de videos nao existe:
  echo %MEDIA_ROOT%
  echo Edite custom_env.bat
  goto fim
)
if not exist logs mkdir logs
pm2 describe lan-video-api >nul 2>&1
if errorlevel 1 (
  echo Iniciando processos PM2...
  pm2 start ecosystem.config.js
) else (
  echo Reiniciando processos PM2...
  pm2 restart ecosystem.config.js --update-env
)
if errorlevel 1 goto fim
pm2 save
echo.
echo Pronto. Acesse http://10.1.1.73:3000/apogee
pm2 status
:fim
echo.
pause
