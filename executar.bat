@echo off
setlocal enabledelayedexpansion

echo === Iniciando geração da extensão ===
call npm run build
if errorlevel 1 goto :erro

call npm run prepare:extension
if errorlevel 1 goto :erro

call npm run build:extension
if errorlevel 1 goto :erro

echo === Processo concluído com sucesso ===
exit /b 0

:erro
echo === Ocorreu um erro durante o processo ===
exit /b %errorlevel%
