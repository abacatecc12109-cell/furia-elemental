@echo off
rem Abre o servidor do jogo na porta 8795 e atualiza sozinho pelo GitHub (o link publico tools\link-publico.cmd aponta para ela).
cd /d "%~dp0.."
set PORT=8795
node tools\vigia.js
