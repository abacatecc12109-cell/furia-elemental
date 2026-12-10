@echo off
rem Abre o painel da dupla: mostra o que o parceiro esta fazendo e deixa mandar mensagens.
cd /d "%~dp0.."
title Dupla - Furia Elemental
node tools\dupla-claude\scripts\dupla.js painel
pause
