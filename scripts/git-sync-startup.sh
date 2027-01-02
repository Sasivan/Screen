#!/bin/bash
# Git Sync Startup Script for Lightning AI Studio (Linux/macOS)
#
# Starts the automatic git synchronization service.
# Integrates with Lightning Studio startup mechanism.
# Prevents duplicate processes and auto-recovers from crashes.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

COMMAND="${1:-start}"

log() {
    local level="${2:-INFO}"
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] [$level] $1"
}

get_existing_pid() {
    if [[ -f .git-sync.pid ]]; then
        local pid
        pid=$(cat .git-sync.pid 2>/dev/null | tr -d '[:space:]')
        if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
            # Verify it's our node process
            if ps -p "$pid" -o comm= 2>/dev/null | grep -q node; then
                echo "$pid"
                return 0
            fi
        fi
        # Stale PID file
        rm -f .git-sync.pid
    fi
    return 1
}

start_sync() {
    log "Starting Git Sync service..."
    
    local existing_pid
    if existing_pid=$(get_existing_pid); then
        log "Git Sync already running (PID: $existing_pid)" "WARN"
        return 0
    fi
    
    if [[ ! -d .git ]]; then
        log "Not a git repository" "ERROR"
        return 1
    fi
    
    if [[ ! -f scripts/git-sync.js ]]; then
        log "Sync script not found" "ERROR"
        return 1
    fi
    
    # Start in background
    nohup node scripts/git-sync.js start >/dev/null 2>&1 &
    local pid=$!
    
    # Wait a moment for startup
    sleep 3
    
    # Verify it's running
    if kill -0 "$pid" 2>/dev/null && [[ -f .git-sync.pid ]]; then
        local saved_pid
        saved_pid=$(cat .git-sync.pid 2>/dev/null | tr -d '[:space:]')
        if [[ "$saved_pid" == "$pid" ]]; then
            log "Git Sync started (PID: $pid)"
            return 0
        fi
    fi
    
    log "Git Sync may have crashed, check .git-sync.log" "ERROR"
    return 1
}

stop_sync() {
    local existing_pid
    if existing_pid=$(get_existing_pid); then
        log "Stopping Git Sync (PID: $existing_pid)"
        kill -TERM "$existing_pid" 2>/dev/null
        # Wait for graceful shutdown
        local count=0
        while kill -0 "$existing_pid" 2>/dev/null && [[ $count -lt 10 ]]; do
            sleep 1
            ((count++))
        done
        if kill -0 "$existing_pid" 2>/dev/null; then
            kill -KILL "$existing_pid" 2>/dev/null
        fi
        log "Git Sync stopped"
        return 0
    else
        log "Git Sync not running" "WARN"
        return 0
    fi
}

status_sync() {
    node scripts/git-sync.js status
}

case "$COMMAND" in
    start)
        start_sync
        ;;
    stop)
        stop_sync
        ;;
    restart)
        stop_sync
        sleep 2
        start_sync
        ;;
    status)
        status_sync
        ;;
    *)
        echo "Usage: $0 [start|stop|restart|status]"
        exit 1
        ;;
esac