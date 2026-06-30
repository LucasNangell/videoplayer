$ErrorActionPreference = "Continue"
Set-Location $PSScriptRoot
if (-not (Test-Path "custom_env.bat")) { Write-Host "AVISO: sem custom_env.bat" }
if (Test-Path "custom_env.bat") { cmd /c "call custom_env.bat" }
if (-not $env:MEDIA_ROOT) { $env:MEDIA_ROOT = Join-Path $PWD "media" }
$env:NODE_ENV = "production"
$env:HOST = "0.0.0.0"
$env:PORT = "4000"
$env:DB_PATH = Join-Path $PWD "apps\api\data\app.db"
if (-not $env:REINDEX_ON_START) { $env:REINDEX_ON_START = "true" }
if (-not (Test-Path $env:MEDIA_ROOT)) {
  Write-Host "ERRO: MEDIA_ROOT nao existe: $($env:MEDIA_ROOT)" -ForegroundColor Red
  Read-Host "ENTER para sair"
  exit 1
}
Write-Host "Iniciando API..."
Start-Process cmd -ArgumentList "/k", "`"$PSScriptRoot\run-api.bat`"" -WindowStyle Normal
Start-Sleep -Seconds 2
Write-Host "Iniciando WEB..."
Start-Process cmd -ArgumentList "/k", "`"$PSScriptRoot\run-web.bat`"" -WindowStyle Normal
Write-Host "URLs: http://10.1.1.73:3000/apogee"
Read-Host "ENTER para fechar esta janela"
