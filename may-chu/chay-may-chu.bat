@echo off
title May chu AI - Nhat ky thi cong
echo Dang khoi dong Ollama...
start "" /min ollama serve
timeout /t 3 >nul
echo.
echo Sao chep dia chi https://...trycloudflare.com hien ben duoi va dan vao app (Chon AI - May chu rieng).
echo Giu cua so nay mo trong luc dung app.
echo.
cloudflared tunnel --url http://localhost:11434 --http-host-header localhost:11434
pause
