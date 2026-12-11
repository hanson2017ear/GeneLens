@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
title GeneLens
if exist "runtime\python\python.exe" (
  "runtime\python\python.exe" -X utf8 -B start.py %*
) else (
  python -X utf8 -B start.py %*
)
if errorlevel 1 pause
