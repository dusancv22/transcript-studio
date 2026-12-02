@echo off
:: Launch Transcript Studio — hidden server, incognito browser, auto-cleanup on close.
cd /d "%~dp0"

:: Kill any leftover server on port 8008
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8008.*LISTENING"') do (
    taskkill /F /T /PID %%a >nul 2>&1
)

:: Start server in a hidden window via VBS helper
cscript //nologo start_server.vbs

:: Wait for server to be ready (up to 15 seconds)
set /a attempts=0
:wait_loop
if %attempts% geq 15 (
    echo Server failed to start within 15 seconds.
    exit /b 1
)
powershell -Command "try { $null = Invoke-WebRequest -Uri http://127.0.0.1:8008 -UseBasicParsing -TimeoutSec 1; exit 0 } catch { exit 1 }" >nul 2>&1
if %errorlevel% neq 0 (
    set /a attempts+=1
    timeout /t 1 /nobreak >nul
    goto wait_loop
)

:: Launch Chrome incognito with a unique user-data-dir so we get our own process
:: This ensures start /wait actually blocks until THIS window closes
set "TMPPROFILE=%TEMP%\transcript-studio-chrome-%RANDOM%"
start /wait "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --incognito --new-window --user-data-dir="%TMPPROFILE%" http://127.0.0.1:8008

:: Browser closed — kill the server
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8008.*LISTENING"') do (
    taskkill /F /T /PID %%a >nul 2>&1
)

:: Clean up temp profile
if exist "%TMPPROFILE%" rmdir /s /q "%TMPPROFILE%" >nul 2>&1
