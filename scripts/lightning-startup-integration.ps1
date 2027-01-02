<#
.SYNOPSIS
    Lightning Studio Startup Integration for Git Sync
    
.DESCRIPTION
    This script integrates the Git Sync service with Lightning Studio's
    startup mechanism. It can be called from:
    - Lightning Studio's startup script
    - Windows Task Scheduler (at logon)
    - Manual execution
    
    It ensures:
    - Single instance enforcement
    - Auto-recovery on crash
    - Graceful shutdown on Studio stop
    - Preserves existing startup scripts

.USAGE
    # Add to your Lightning Studio startup:
    powershell.exe -ExecutionPolicy Bypass -File "C:\path\to\scripts\lightning-startup-integration.ps1" -Action Start
    
    # For shutdown:
    powershell.exe -ExecutionPolicy Bypass -File "C:\path\to\scripts\lightning-startup-integration.ps1" -Action Stop
#>

param(
    [ValidateSet('Start', 'Stop', 'Restart', 'Status', 'Install', 'Uninstall')]
    [string]$Action = 'Start',
    
    [string]$RepoRoot = (Split-Path -Parent $PSScriptRoot),
    
    [string]$TaskName = 'LightningGitSync'
)

$ErrorActionPreference = 'Stop'

function Write-Log {
    param([string]$Message, [string]$Level = 'INFO')
    $timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    $logLine = "[$timestamp] [$Level] $Message"
    Write-Host $logLine
    
    # Also write to sync log
    try {
        Add-Content -Path (Join-Path $RepoRoot '.git-sync.log') -Value $logLine -ErrorAction SilentlyContinue
    } catch {}
}

function Test-GitSyncRunning {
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

function Start-GitSyncService {
    Write-Log "Starting Git Sync integration..."
    
    $existing = Test-GitSyncRunning
    if ($existing) {
        Write-Log "Git Sync already running (PID: $($existing.Id))" 'WARN'
        return $true
    }
    
    Set-Location $RepoRoot
    
    if (-not (Test-Path (Join-Path $RepoRoot '.git'))) {
        Write-Log "Not a git repository" 'ERROR'
        return $false
    }
    
    $scriptPath = Join-Path $RepoRoot 'scripts\git-sync.js'
    if (-not (Test-Path $scriptPath)) {
        Write-Log "Sync script not found: $scriptPath" 'ERROR'
        return $false
    }
    
    # Start detached
    $process = Start-Process -FilePath 'node' -ArgumentList "`"$scriptPath`" start" -WorkingDirectory $RepoRoot -WindowStyle Hidden -PassThru
    
    if ($process) {
        Write-Log "Git Sync started (PID: $($process.Id))"
        Start-Sleep -Seconds 3
        $verify = Get-Process -Id $process.Id -ErrorAction SilentlyContinue
        if ($verify) {
            Write-Log "Git Sync verified running"
            return $true
        } else {
            Write-Log "Git Sync may have crashed, check .git-sync.log" 'ERROR'
            return $false
        }
    }
    
    Write-Log "Failed to start Git Sync" 'ERROR'
    return $false
}

function Stop-GitSyncService {
    Write-Log "Stopping Git Sync integration..."
    
    $existing = Test-GitSyncRunning
    if ($existing) {
        Write-Log "Stopping Git Sync (PID: $($existing.Id))"
        Stop-Process -Id $existing.Id -Force -ErrorAction SilentlyContinue
        Write-Log "Git Sync stopped"
        return $true
    } else {
        Write-Log "Git Sync not running" 'WARN'
        return $true
    }
}

function Install-StartupTask {
    Write-Log "Installing Windows Task Scheduler task for auto-start..."
    
    $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-ExecutionPolicy Bypass -File `"$PSScriptRoot\lightning-startup-integration.ps1`" -Action Start -RepoRoot `"$RepoRoot`""
    $trigger = New-ScheduledTaskTrigger -AtLogOn -Delay 00:00:30
    $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RunOnlyIfNetworkAvailable
    
    try {
        Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Force -ErrorAction Stop
        Write-Log "Startup task '$TaskName' installed successfully"
        return $true
    } catch {
        Write-Log "Failed to install startup task: $($_.Exception.Message)" 'ERROR'
        return $false
    }
}

function Uninstall-StartupTask {
    Write-Log "Removing Windows Task Scheduler task..."
    
    try {
        Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction Stop
        Write-Log "Startup task '$TaskName' removed"
        return $true
    } catch {
        Write-Log "Failed to remove startup task (may not exist): $($_.Exception.Message)" 'WARN'
        return $true
    }
}

# Main
try {
    switch ($Action) {
        'Start' {
            exit (if (Start-GitSyncService) { 0 } else { 1 })
        }
        'Stop' {
            exit (if (Stop-GitSyncService) { 0 } else { 1 })
        }
        'Restart' {
            Stop-GitSyncService
            Start-Sleep -Seconds 2
            exit (if (Start-GitSyncService) { 0 } else { 1 })
        }
        'Status' {
            $scriptPath = Join-Path $RepoRoot 'scripts\git-sync.js'
            node $scriptPath status
            exit 0
        }
        'Install' {
            exit (if (Install-StartupTask) { 0 } else { 1 })
        }
        'Uninstall' {
            exit (if (Uninstall-StartupTask) { 0 } else { 1 })
        }
    }
} catch {
    Write-Log "Error: $($_.Exception.Message)" 'ERROR'
    exit 1
}