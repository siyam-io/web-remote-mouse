@echo off
setlocal
title WebRemoteMouse Virtual PC Mic Setup
cd /d "%~dp0"

:: Check for admin rights
net session >nul 2>&1
if %errorLevel% == 0 (
    echo [OK] Running as Administrator.
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup_virtual_mic.ps1"
) else (
    echo Requesting Administrator privileges...
    powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Start-Process powershell.exe -Verb RunAs -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File \"%~dp0setup_virtual_mic.ps1\"'"
)
