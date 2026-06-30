@echo off
cd /d "%~dp0"
title VideoPlayer Diagnostico
echo ========================================
echo DIAGNOSTICO VideoPlayer
echo Pasta: %CD%
echo ========================================
echo.
echo [Node.js]
where node 2>nul
if errorlevel 1 (echo FALHA: Node nao encontrado) else node -v
echo.
echo [Arquivos]
if exist "apps\api\dist\index.js" (echo OK api) else (echo FALTA api dist\index.js)
if exist "apps\web\apps\web\server.js" (echo OK web apps\web) else if exist "apps\web\server.js" (echo OK web raiz) else (echo FALTA web server.js)
if exist "run-api.bat" (echo OK run-api.bat) else (echo FALTA run-api.bat)
if exist "run-web.bat" (echo OK run-web.bat) else (echo FALTA run-web.bat)
if exist "custom_env.bat" (echo OK custom_env.bat) else (echo FALTA custom_env.bat)
echo.
echo [MEDIA_ROOT]
if exist "custom_env.bat" (
  call custom_env.bat
  echo MEDIA_ROOT=%MEDIA_ROOT%
  if exist "%MEDIA_ROOT%" (echo OK pasta existe) else (echo FALHA pasta nao existe)
)
echo.
echo Fim do diagnostico.
pause
