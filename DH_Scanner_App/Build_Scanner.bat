@echo off
echo ========================================
echo   DH Hardware Scanner Obfuscated Build
echo ========================================

powershell.exe -ExecutionPolicy Bypass -File "%~dp0Obfuscate_And_Build.ps1"

if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Build failed!
    pause
    exit /b %errorlevel%
)

echo.
echo [DONE] Obfuscated EXE built and synced to dh-frontend\public\downloads\
pause
