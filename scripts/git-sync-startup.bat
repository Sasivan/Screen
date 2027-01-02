@echo off
REM Git Sync Startup Script for Lightning AI Studio (Windows Batch)
REM 
REM Starts the automatic git synchronization service.
REM Integrates with Lightning Studio startup mechanism.
REM Prevents duplicate processes and auto-recovers from crashes.

set REPO_ROOT=%~dp0..
cd /d "%REPO_ROOT%"

if "%1"=="" set COMMAND=start
if not "%1"=="" set COMMAND=%1

if "%COMMAND%"=="start" goto :start
if "%COMMAND%"=="stop" goto :stop
if "%COMMAND%"=="restart" goto :restart
if "%COMMAND%"=="status" goto :status

echo Usage: %~nx0 [start^|stop^|restart^|status]
exit /b 1

:start
echo [INFO] Starting Git Sync service...
if exist ".git-sync.pid" (
    for /f "tokens=*" %%i in (.git-sync.pid) do set PID=%%i
    tasklist /FI "PID eq %PID%" /FI "IMAGENAME eq node.exe" 2>nul | find "node.exe" >nul
    if not errorlevel 1 (
        echo [WARN] Git Sync already running (PID: %PID%)
        exit /b 0
    ) else (
        echo [WARN] Stale PID file, removing...
        del ".git-sync.pid"
    )
)

if not exist ".git" (
    echo [ERROR] Not a git repository
    exit /b 1
)

if not exist "scripts\git-sync.js" (
    echo [ERROR] Sync script not found
    exit /b 1
)

start /b node "scripts\git-sync.js" start
timeout /t 3 /nobreak >nul

REM Verify it started
if exist ".git-sync.pid" (
    for /f "tokens=*" %%i in (.git-sync.pid) do set NEWPID=%%i
    tasklist /FI "PID eq %NEWPID%" /FI "IMAGENAME eq node.exe" 2>nul | find "node.exe" >nul
    if not errorlevel 1 (
        echo [INFO] Git Sync started (PID: %NEWPID%)
        exit /b 0
    )
)

echo [ERROR] Git Sync may have crashed, check .git-sync.log
exit /b 1

:stop
if exist ".git-sync.pid" (
    for /f "tokens=*" %%i in (.git-sync.pid) do set PID=%%i
    tasklist /FI "PID eq %PID%" /FI "IMAGENAME eq node.exe" 2>nul | find "node.exe" >nul
    if not errorlevel 1 (
        echo [INFO] Stopping Git Sync (PID: %PID%)...
        taskkill /PID %PID% /F /T >nul 2>&1
        echo [INFO] Git Sync stopped
        exit /b 0
    ) else (
        echo [WARN] Git Sync not running (stale PID file)
        del ".git-sync.pid"
        exit /b 0
    )
) else (
    echo [WARN] Git Sync not running
    exit /b 0
)

:restart
call %~nx0 stop
timeout /t 2 /nobreak >nul
call %~nx0 start
exit /b

:status
node "scripts\git-sync.js" status
exit /b