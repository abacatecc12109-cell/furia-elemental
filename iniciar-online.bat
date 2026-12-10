@echo off
chcp 65001 >nul
title Furia Elemental - servidor online
cd /d "%~dp0"
echo Ligando o servidor do jogo...
start "Furia Elemental - servidor" /min node server.js
timeout /t 2 /nobreak >nul
echo Abrindo o link publico (procure a linha com trycloudflare.com)...
echo Quando aparecer, abra o link no navegador, clique em ONLINE e mande o link da sala pro seu amigo.
echo Feche esta janela para desligar o link.
echo.
tools\cloudflared.exe tunnel --no-autoupdate --url http://localhost:8787
