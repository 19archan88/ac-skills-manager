@echo off
setlocal
node "%~dp0scripts\start.mjs"
if errorlevel 1 pause
