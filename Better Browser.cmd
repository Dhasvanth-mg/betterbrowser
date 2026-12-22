@echo off
cd /d "%~dp0"
if exist "%~dp0out\Better Browser 0.4.0\Better Browser.exe" (
  start "" "%~dp0out\Better Browser 0.4.0\Better Browser.exe"
  exit /b
)
start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0."
