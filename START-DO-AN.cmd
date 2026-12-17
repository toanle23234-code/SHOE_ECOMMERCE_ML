@echo off
where node >nul 2>nul
if errorlevel 1 (
    echo Chua tim thay Node.js. Hay cai Node.js va mo lai file nay.
    pause
    exit /b 1
)
node "%~dp0run-local.cjs" --open
if errorlevel 1 (
    pause
    exit /b 1
)
