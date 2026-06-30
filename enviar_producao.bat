@echo off
set "DESTINO=\\cgrafsysvm\sistemas cgraf\Video Markers"
set "ORIGEM=D:\Antigravity\Backup\VideoPlayer\deploy"

echo Apagando e copiando...

REM Cria pasta vazia temporária
set "VAZIA=%TEMP%\empty_%RANDOM%"
mkdir "%VAZIA%" 2>nul

REM Espelha a pasta vazia no destino (apaga tudo, mantém a pasta)
robocopy "%VAZIA%" "%DESTINO%" /MIR /R:0 /W:0 /MT:64 /NFL /NDL /NJH /NJS >nul

REM Remove a pasta vazia temporária
rmdir "%VAZIA%" 2>nul

REM Copia o novo conteúdo SEM informações de auditoria
robocopy "%ORIGEM%" "%DESTINO%" /E /COPY:DAT /R:0 /W:0 /MT:64 /NFL /NDL /NJH /NJS

if %errorlevel% leq 7 (
    echo.
    echo Concluido com sucesso!
) else (
    echo.
    echo ATENCAO: Copia finalizada com alguns avisos. Codigo: %errorlevel%
)
pause