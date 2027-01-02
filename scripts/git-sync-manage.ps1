<#
.SYNOPSIS
    Git Sync Management Commands
    
.DESCRIPTION
    Provides easy management commands for the Git Sync service:
    - status: Show current sync status
    - pause: Pause synchronization
    - resume: Resume synchronization  
    - stop: Stop the service
    - start: Start the service
    - restart: Restart the service
    - sync: Force immediate sync
    - logs: Show recent logs
    - install: Install auto-startup
    - uninstall: Remove auto-startup

.USAGE
    powershell.exe -ExecutionPolicy Bypass -File "scripts\git-sync-manage.ps1" status
    powershell.exe -ExecutionPolicy Bypass -File "scripts\git-sync-manage.ps1" pause
    powershell.exe -ExecutionPolicy Bypass -File "scripts\git-sync-manage.ps1" logs -Lines 50
#>

param(
    [ValidateSet('status', 'pause', 'resume', 'stop', 'start', 'restart', 'sync', 'logs', 'install', 'uninstall')]
    [string]$Command = 'status',
    
    [string]$RepoRoot = (Split-Path -Parent $PSScriptRoot),
    
    [int]$Lines = 30
)

$ErrorActionPreference = 'Stop'

function Write-Log {
    param([string]$Message, [string]$Level = 'INFO')
    $timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    Write-Host "[$timestamp] [$Level] $Message"
}

function Get-SyncPid {
    $pidFile = Join-Path $RepoRoot '.git-sync.pid'
    if (Test-Path $pidFile) {
        try {
            $pid = [int](Get-Content $pidFile -Raw).Trim()
            $process = Get-Process -Id $pid -ErrorAction SilentlyContinue
            if ($process -and $process.ProcessName -eq 'node') {
                return $process
            }
        } catch {}
    }
    return $null
}

function Send-Signal {
    param([string]$Signal)
    $process = Get-SyncPid
    if ($process) {
        # On Windows, we use a file-based signaling approach
        $signalFile = Join-Path $RepoRoot ".git-sync-signal"
        $Signal | Out-File -FilePath $signalFile -Encoding utf8
        Write-Log "Signal '$Signal' sent to Git Sync (PID: $($process.Id))"
        return $true
    } else {
        Write-Log "Git Sync not running" 'WARN'
        return $false
    }
}

function Show-Status {
    Write-Log "Fetching Git Sync status..."
    Set-Location $RepoRoot
    $scriptPath = Join-Path $RepoRoot 'scripts\git-sync.js'
    node $scriptPath status
}

function Show-Logs {
    param([int]$LineCount = 30)
    $logFile = Join-Path $RepoRoot '.git-sync.log'
    if (Test-Path $logFile) {
        Write-Log "Last $LineCount lines of .git-sync.log:"
        Get-Content $logFile -Tail $LineCount
    } else {
        Write-Log "Log file not found: $logFile" 'WARN'
    }
}

function Force-Sync {
    Write-Log "Forcing immediate sync..."
    Set-Location $RepoRoot
    $scriptPath = Join-Path $RepoRoot 'scripts\git-sync.js'
    node $scriptPath sync
}

function Start-Service {
    $existing = Get-SyncPid
    if ($existing) {
        Write-Log "Git Sync already running (PID: $($existing.Id))" 'WARN'
        return
    }
    
    Write-Log "Starting Git Sync service..."
    Set-Location $RepoRoot
    $scriptPath = Join-Path $RepoRoot 'scripts\git-sync.js'
    $process = Start-Process -FilePath 'node' -ArgumentList "`"$scriptPath`" start" -WorkingDirectory $RepoRoot -WindowStyle Hidden -PassThru
    
    if ($process) {
        Write-Log "Git Sync started (PID: $($process.Id))"
        Start-Sleep -Seconds 3
        $verify = Get-Process -Id $process.Id -ErrorAction SilentlyContinue
        if ($verify) {
            Write-Log "Git Sync verified running"
        } else {
            Write-Log "Git Sync may have crashed, check .git-sync.log" 'ERROR'
        }
    } else {
        Write-Log "Failed to start Git Sync" 'ERROR'
    }
}

function Stop-Service {
    $existing = Get-SyncPid
    if ($existing) {
        Write-Log "Stopping Git Sync (PID: $($existing.Id))"
        Stop-Process -Id $existing.Id -Force -ErrorAction SilentlyContinue
        Write-Log "Git Sync stopped"
    } else {
        Write-Log "Git Sync not running" 'WARN'
    }
}

function Install-AutoStart {
    $integrationScript = Join-Path $RepoRoot 'scripts\lightning-startup-integration.ps1'
    if (Test-Path $integrationScript) {
        powershell.exe -ExecutionPolicy Bypass -File $integrationScript -Action Install
    } else {
        Write-Log "Integration script not found" 'ERROR'
    }
}

function Uninstall-AutoStart {
    $integrationScript = Join-Path $RepoRoot 'scripts\lightning-startup-integration.ps1'
    if (Test-Path $integrationScript) {
        powershell.exe -ExecutionPolicy Bypass -File $integrationScript -Action Uninstall
    } else {
        Write-Log "Integration script not found" 'ERROR'
    }
}

# Main
try {
    switch ($Command) {
        'status' { Show-Status }
        'pause' { Send-Signal 'PAUSE' }
        'resume' { Send-Signal 'RESUME' }
        'stop' { Stop-Service }
        'start' { Start-Service }
        'restart' { Stop-Service; Start-Sleep -Seconds 2; Start-Service }
        'sync' { Force-Sync }
        'logs' { Show-Logs -LineCount $Lines }
        'install' { Install-AutoStart }
        'uninstall' { Uninstall-AutoStart }
    }
} catch {
    Write-Log "Error: $($_.Exception.Message)" 'ERROR'
    exit 1
}