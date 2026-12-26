@echo off
rem Aberto pelo atalho da area de trabalho. Fechar esta janela desliga o app.
cd /d "%~dp0.."
call npm run build || goto erro
rem O npm troca o titulo da janela, por isso ele e definido so aqui.
title Financeiro - TESTE (tudo e apagado ao fechar)
node --env-file-if-exists=.env src/servidor.ts --abrir || goto erro
exit /b 0

:erro
title Financeiro - ERRO
pause
exit /b 1
