@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
title GeneLens - Qwen3
"runtime\python\python.exe" -X utf8 -B get_model.py
pause
