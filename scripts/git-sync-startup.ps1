<#
.SYNOPSIS
    Git Sync Startup Script for Lightning AI Studio
    
.DESCRIPTION
    Starts the automatic git synchronization service.
    Integrates with Lightning Studio startup mechanism.
    Prevents duplicate processes and auto-recovers from crashes.

.NOTES
    Place this in your Lightning Studio startup scripts or call from
    your existing startup mechanism.
#>

param(
    [string]$RepoRoot = (Split-Path -Parent $PSScriptRoot),
    [switch]$ForceRestart
)

$ErrorActionPreference = 'Stop'

function Write-Log {
    param([string]$Message, [string]$Level = 'INFO')
    $timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    Write-Host "[$timestamp] [$Level] $Message"
}

function Get-ExistingSyncProcess {
    $pidFile = Join-Path $RepoRoot '.git-sync.pid'
    if (Test-Path $pidFile) {
        try {
            $pid = [int](Get-Content $pidFile -Raw).Trim()
            $process = Get-Process -Id $pid -ErrorAction SilentlyContinue
            if ($process -and $process.ProcessName -eq 'node') {
                return $process
            }
        } catch {
            # Stale PID file
            Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
        }
    }
    return $null
}

function Start-GitSync {
    param([string]$RepoRoot)
    
    Write-Log "Starting Git Sync service..."
    
    # Check if already running
    $existing = Get-ExistingSyncProcess
    if ($existing -and -not $ForceRestart) {
        Write-Log "Git Sync already running (PID: $($existing.Id))" 'WARN'
        return $false
    }
    
    if ($existing -and $ForceRestart) {
        Write-Log "Force restart: stopping existing process (PID: $($existing.Id))" 'WARN'
        Stop-Process -Id $existing.Id -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 2
    }
    
    # Ensure we're in the repo
    Set-Location $RepoRoot
    
    # Verify git repo
    if (-not (Test-Path (Join-Path $RepoRoot '.git'))) {
        Write-Log "Not a git repository: $RepoRoot" 'ERROR'
        return $false
    }
    
    # Start the sync service in background
    $scriptPath = Join-Path $RepoRoot 'scripts\git-sync.js'
    if (-not (Test-Path $scriptPath)) {
        Write-Log "Sync script not found: $scriptPath" 'ERROR'
        return $false
    }
    
    # Use Start-Process to run detached
    $process = Start-Process -FilePath 'node' -ArgumentList "`"$scriptPath`" start" -WorkingDirectory $RepoRoot -WindowStyle Hidden -PassThru
    
    if ($process) {
        Write-Log "Git Sync started (PID: $($process.Id))"
        
        # Verify it's running after a moment
        Start-Sleep -Seconds 3
        $verify = Get-Process -Id $process.Id -ErrorAction SilentlyContinue
        if ($verify) {
            Write-Log "Git Sync verified running"
            return $true
        } else {
            Write-Log "Git Sync may have crashed, check .git-sync.log" 'ERROR'
            return $false
        }
    } else {
        Write-Log "Failed to start Git Sync" 'ERROR'
        return $false
    }
}

function Stop-GitSync {
    param([string]$RepoRoot)
    
    $existing = Get-ExistingSyncProcess
    if ($existing) {
        Write-Log "Stopping Git Sync (PID: $($existing.Id))"
        Stop-Process -Id $existing.Id -Force -ErrorAction SilentlyContinue
        Write-Log "Git Sync stopped"
        return $true
    } else {
        Write-Log "Git Sync not running" 'WARN'
        return $false
    }
}

function Get-GitSyncStatus {
    param([string]$RepoRoot)
    
    Set-Location $RepoRoot
    $scriptPath = Join-Path $RepoRoot 'scripts\git-sync.js'
    node $scriptPath status
}

# Main
try {
    $command = 'start'
    if ($args.Count -gt 0) { $command = $args[0] }
    
    switch ($command) {
        'start' { Start-GitSync -RepoRoot $RepoRoot }
        'stop' { Stop-GitSync -RepoRoot $RepoRoot }
        'restart' { 
            Stop-GitSync -RepoRoot $RepoRoot
            Start-Sleep -Seconds 2
            Start-GitSync -RepoRoot $RepoRoot -ForceRestart
        }
        'status' { Get-GitSyncStatus -RepoRoot $RepoRoot }
        default {
            Write-Log "Unknown command: $command" 'ERROR'
            Write-Log "Usage: $($MyInvocation.MyCommand) [start|stop|restart|status]"
        }
    }
} catch {
    Write-Log "Error: $($_.Exception.Message)" 'ERROR'
    exit 1
}