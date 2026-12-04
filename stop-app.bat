@echo off
title Tu Thuoc Gia Dinh - Stop Services
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\stop-all.ps1"
pause
