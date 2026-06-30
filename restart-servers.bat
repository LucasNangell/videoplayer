@echo off
setlocal

set "PROJECT_ROOT=%~dp0"

if exist "%PROJECT_ROOT%custom_env.bat" (
  call "%PROJECT_ROOT%custom_env.bat"
) else (
  set "MEDIA_ROOT=%PROJECT_ROOT%media"
)

rem Garante que MEDIA_ROOT existe
powershell -NoLogo -NoProfile -Command ^
  "if (-not (Test-Path '%MEDIA_ROOT%')) { New-Item -ItemType Directory -Path '%MEDIA_ROOT%' | Out-Null }"


rem Finaliza processos node e tsx e limpa as portas 3000 (web) e 4000 (API)
powershell -NoLogo -NoProfile -Command ^
  "taskkill /F /IM node.exe /T 2>$null; taskkill /F /IM tsx.exe /T 2>$null; $ports = 3000,4000; $pidsFound = Get-NetTCPConnection -LocalPort $ports -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique; foreach ($p in $pidsFound) { try { Stop-Process -Id $p -Force -ErrorAction SilentlyContinue } catch {} }"

rem Inicia API em nova janela com os parametros que confirmamos que funcionam
start "api-dev" powershell -NoLogo -NoProfile -NoExit -Command ^
  "$env:MEDIA_ROOT='%MEDIA_ROOT%'; $env:HOST='0.0.0.0'; $env:REINDEX_ON_START='false'; Set-Location -Path '%PROJECT_ROOT%'; npm run dev --workspace apps/api"

rem Inicia web em nova janela
start "web-dev" powershell -NoLogo -NoProfile -NoExit -Command ^
  "Set-Location -Path '%PROJECT_ROOT%'; npm run dev --workspace apps/web"

endlocal
