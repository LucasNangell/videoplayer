@echo off
cd /d "%~dp0"
title Iniciar VideoPlayer
echo Pasta: %CD%
echo.
if not exist run-api.bat goto erro
if not exist run-web.bat goto erro
if exist custom_env.bat call custom_env.bat
if not defined MEDIA_ROOT set MEDIA_ROOT=%CD%\media
if not exist "%MEDIA_ROOT%" (
  echo ERRO: pasta de videos nao existe:
  echo %MEDIA_ROOT%
  echo Edite custom_env.bat
  goto fim
)
if not exist apps\api\dist\index.js (
  echo ERRO: falta apps\api\dist\index.js
  goto fim
)
where node >nul 2>&1
if errorlevel 1 (
  echo ERRO: Node.js nao instalado ou fora do PATH
  goto fim
)
echo Iniciando API e WEB em novas janelas...
start "API" cmd /k "%~dp0run-api.bat"
timeout /t 2 >nul
start "WEB" cmd /k "%~dp0run-web.bat"
echo.
echo Pronto. Acesse http://10.1.1.73:3000/apogee
goto fim
:erro
echo ERRO: arquivos faltando nesta pasta
:fim
echo.
pause
