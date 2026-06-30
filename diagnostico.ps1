# VideoPlayer - PowerShell (use se .bat fechar sozinho)
$ErrorActionPreference = "Continue"
Set-Location $PSScriptRoot
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " VideoPlayer - Diagnostico (PowerShell)" -ForegroundColor Cyan
Write-Host " Pasta: $PWD" -ForegroundColor Cyan
Write-Host "========================================"
Write-Host ""
Write-Host "[Node]"
try { node -v } catch { Write-Host "FALHA: node nao encontrado" -ForegroundColor Red }
Write-Host ""
Write-Host "[Arquivos]"
@(
  "apps\api\dist\index.js",
  "apps\web\apps\web\server.js",
  "run-api.bat",
  "run-web.bat",
  "custom_env.bat"
) | ForEach-Object {
  if (Test-Path $_) { Write-Host " OK $_" -ForegroundColor Green }
  else { Write-Host " FALTA $_" -ForegroundColor Red }
}
if (Test-Path "custom_env.bat") {
  cmd /c "custom_env.bat & set MEDIA_ROOT" 2>$null | Out-Null
  $mr = $env:MEDIA_ROOT
  if ($mr) {
    Write-Host ""
    Write-Host "MEDIA_ROOT=$mr"
    if (Test-Path $mr) { Write-Host " OK pasta existe" -ForegroundColor Green }
    else { Write-Host " FALHA pasta nao existe" -ForegroundColor Red }
  }
}
Write-Host ""
Read-Host "Pressione ENTER para fechar"
