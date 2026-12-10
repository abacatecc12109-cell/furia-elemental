@echo off
"%~dp0cloudflared.exe" tunnel --no-autoupdate --url http://localhost:8795
