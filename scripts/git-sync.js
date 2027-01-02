#!/usr/bin/env node
/**
 * Automatic Git Synchronization for Lightning AI Studio
 * 
 * Watches for file changes, debounces them, and automatically
 * commits and pushes to GitHub.
 */

import { watch } from 'chokidar';
import { execSync, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const SCRIPT_URL = import.meta.url;
const SCRIPT_PATH = fileURLToPath(SCRIPT_URL);
const SCRIPT_DIR = path.dirname(SCRIPT_PATH);
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const LOG_FILE = path.join(REPO_ROOT, '.git-sync.log');
const PID_FILE = path.join(REPO_ROOT, '.git-sync.pid');
const STATE_FILE = path.join(REPO_ROOT, '.git-sync-state.json');
const SIGNAL_FILE = path.join(REPO_ROOT, '.git-sync-signal');

// Debug: log paths on startup
console.log(`[DEBUG] SCRIPT_URL: ${SCRIPT_URL}`);
console.log(`[DEBUG] SCRIPT_PATH: ${SCRIPT_PATH}`);
console.log(`[DEBUG] SCRIPT_DIR: ${SCRIPT_DIR}`);
console.log(`[DEBUG] REPO_ROOT: ${REPO_ROOT}`);
console.log(`[DEBUG] .git exists: ${fs.existsSync(path.join(REPO_ROOT, '.git'))}`);

// Configuration
const CONFIG = {
  debounceMs: 20000,          // 20 seconds of inactivity
  watchPaths: ['.'],          // Watch entire repo
  ignoredPaths: [
    '**/.git/**',
    '**/node_modules/**',
    '**/dist/**',
    '**/*.blend',
    '**/*.blend1',
    '**/*.png',
    '**/assets/**',
    '**/kit-inspect/**',
    '**/public/models/**',
    '!**/public/models/autumn-maple.glb',
    '**/public/textures/**',
    '**/agent-reach',
    '**/.env*',
    '**/*.key',
    '**/*.pem',
    '**/*.p12',
    '**/*.pfx',
    '**/*.sqlite',
    '**/*.db',
    '**/.config/orca/**',
    '**/.lightning/**',
    '**/orca-proxy/**',
    '**/tatus',
    '**/tatus -sb',
    '**/*.log',
    '**/.git-sync.log',
    '**/.git-sync.pid',
    '**/.git-sync-state.json',
  ],
  branch: 'main',
  remote: 'origin',
};

// State
let debounceTimer = null;
let pendingChanges = new Set();
let isSyncing = false;
let isPaused = false;
let watcher = null;

// Load persisted state
function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
      isPaused = state.isPaused ?? false;
      return state;
    }
  } catch (e) {
    log('WARN', `Failed to load state: ${e.message}`);
  }
  return { isPaused: false, lastPush: null };
}

function saveState(state) {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (e) {
    log('ERROR', `Failed to save state: ${e.message}`);
  }
}

// Logging
function log(level, message) {
  const timestamp = new Date().toISOString();
  const line = `[${timestamp}] [${level}] ${message}`;
  console.log(line);
  try {
    fs.appendFileSync(LOG_FILE, line + '\n');
  } catch (e) {
    // Ignore log write errors
  }
}

// Execute git command safely
function git(args, options = {}) {
  try {
    const result = execSync(`git ${args}`, {
      cwd: REPO_ROOT,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe'],
      ...options,
    });
    return { success: true, output: result.trim() };
  } catch (error) {
    return { success: false, output: error.stdout?.toString()?.trim() || '', error: error.stderr?.toString()?.trim() || error.message };
  }
}

// Check if we're in a git repo
function isGitRepo() {
  return fs.existsSync(path.join(REPO_ROOT, '.git'));
}

// Get current branch
function getCurrentBranch() {
  const result = git('branch --show-current');
  return result.success ? result.output : 'unknown';
}

// Get status
function getGitStatus() {
  const result = git('status --porcelain');
  if (!result.success) return [];
  return result.output.split('\n').filter(l => l.trim()).map(l => l.trim());
}

// Check for unpushed commits
function getUnpushedCommits() {
  const result = git(`log ${CONFIG.remote}/${CONFIG.branch}..HEAD --oneline`);
  if (!result.success) return [];
  return result.output.split('\n').filter(l => l.trim());
}

// Check if remote has new commits
function getRemoteCommits() {
  const fetchResult = git(`fetch ${CONFIG.remote} ${CONFIG.branch} --dry-run 2>&1`);
  if (!fetchResult.success && !fetchResult.output.includes('up to date')) {
    log('WARN', `Fetch dry-run failed: ${fetchResult.error}`);
  }
  const result = git(`log HEAD..${CONFIG.remote}/${CONFIG.branch} --oneline`);
  if (!result.success) return [];
  return result.output.split('\n').filter(l => l.trim());
}

// Check if branches have diverged
function hasDiverged() {
  const localCommits = getUnpushedCommits();
  const remoteCommits = getRemoteCommits();
  return localCommits.length > 0 && remoteCommits.length > 0;
}

// Generate descriptive commit message
function generateCommitMessage(changes) {
  const types = {
    'A': 'Add',
    'M': 'Modify',
    'D': 'Delete',
    'R': 'Rename',
    '??': 'Add',
  };

  const summaries = changes.map(change => {
    const parts = change.trim().split(/\s+/, 2);
    if (parts.length < 2) return 'Update unknown';
    const status = parts[0];
    const file = parts[1];
    const type = types[status] || 'Update';
    return `${type} ${file}`;
  });
  
  if (summaries.length === 1) {
    return summaries[0];
  }
  
  return `Sync ${summaries.length} files:\n\n${summaries.map(s => `- ${s}`).join('\n')}`;
}

// Check if file should be ignored
function shouldIgnore(filePath) {
  const relative = path.relative(REPO_ROOT, filePath).replace(/\\/g, '/');
  
  // Check against .gitignore patterns
  for (const pattern of CONFIG.ignoredPaths) {
    const regex = patternToRegex(pattern);
    if (regex.test(relative)) {
      return true;
    }
  }
  
  // Check .gitignore
  try {
    const result = git(`check-ignore "${relative}"`);
    if (result.success && result.output) {
      return true;
    }
  } catch (e) {
    // Ignore errors
  }
  
  return false;
}

function patternToRegex(pattern) {
  // Simple glob to regex conversion
  let regex = pattern
    .replace(/\./g, '\\.')
    .replace(/\*\*/g, '.*')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '.');
  
  if (pattern.startsWith('!')) {
    regex = regex.slice(1);
    return new RegExp(`^${regex}$`);
  }
  
  if (pattern.startsWith('**/')) {
    regex = regex.slice(3);
    return new RegExp(`(^|/)${regex}$`);
  }
  
  return new RegExp(`^${regex}$`);
}

// Main sync function
async function performSync() {
  if (isSyncing || isPaused) return;
  
  isSyncing = true;
  log('INFO', 'Starting synchronization...');
  
  try {
    // Get current status
    const status = getGitStatus();
    if (status.length === 0) {
      log('INFO', 'No changes to sync');
      return;
    }
    
    // Filter out ignored files
    const eligibleChanges = status.filter(change => {
      const file = change.slice(3).trim();
      const fullPath = path.join(REPO_ROOT, file);
      return !shouldIgnore(fullPath);
    });
    
    if (eligibleChanges.length === 0) {
      log('INFO', 'All changes are ignored, nothing to sync');
      return;
    }
    
    log('INFO', `Eligible changes: ${eligibleChanges.length} files`);
    eligibleChanges.forEach(c => log('DEBUG', `  ${c}`));
    
    // Check for divergence
    if (hasDiverged()) {
      log('ERROR', 'Branch has diverged from remote. Manual intervention required.');
      log('ERROR', 'Local commits:', getUnpushedCommits().join(', '));
      log('ERROR', 'Remote commits:', getRemoteCommits().join(', '));
      return;
    }
    
    // Fetch latest from remote
    log('INFO', 'Fetching remote changes...');
    const fetchResult = git(`fetch ${CONFIG.remote} ${CONFIG.branch}`);
    if (!fetchResult.success) {
      log('ERROR', `Fetch failed: ${fetchResult.error}`);
      return;
    }
    
    // Re-check divergence after fetch
    if (hasDiverged()) {
      log('ERROR', 'Branch has diverged after fetch. Manual intervention required.');
      return;
    }
    
    // Stage eligible changes
    for (const change of eligibleChanges) {
      // Parse git status --porcelain format: XY PATH (where XY are status chars, PATH starts at index 3)
      // But handle cases where there might be extra spaces
      const parts = change.trim().split(/\s+/, 2);
      if (parts.length < 2) continue;
      const file = parts[1];
      const addResult = git(`add "${file}"`);
      if (!addResult.success) {
        log('ERROR', `Failed to stage ${file}: ${addResult.error}`);
        return;
      }
    }
    
    // Create commit
    const commitMessage = generateCommitMessage(eligibleChanges);
    const commitResult = git(`commit -m "${commitMessage.replace(/"/g, '\\"')}"`);
    if (!commitResult.success) {
      log('ERROR', `Commit failed: ${commitResult.error}`);
      return;
    }
    
    log('INFO', `Committed: ${commitMessage.split('\n')[0]}`);
    
    // Push to remote
    log('INFO', `Pushing to ${CONFIG.remote}/${CONFIG.branch}...`);
    const pushResult = git(`push ${CONFIG.remote} ${CONFIG.branch}`);
    if (!pushResult.success) {
      if (pushResult.error.includes('rejected') || pushResult.error.includes('non-fast-forward')) {
        log('ERROR', 'Push rejected - remote has new commits. Please pull manually.');
        // Try to reset the commit we just made
        git('reset --soft HEAD~1');
      } else {
        log('ERROR', `Push failed: ${pushResult.error}`);
      }
      return;
    }
    
    log('INFO', 'Push successful!');
    
    // Update state
    const state = loadState();
    state.lastPush = new Date().toISOString();
    saveState(state);
    
  } catch (error) {
    log('ERROR', `Sync error: ${error.message}`);
  } finally {
    isSyncing = false;
  }
}

// Debounced sync trigger
function triggerSync() {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
  debounceTimer = setTimeout(() => {
    performSync();
  }, CONFIG.debounceMs);
  log('DEBUG', `Sync triggered, waiting ${CONFIG.debounceMs}ms debounce...`);
}

// File watcher callback
function onFileChange(event, filePath) {
  if (isPaused) return;
  
  const relative = path.relative(REPO_ROOT, filePath).replace(/\\/g, '/');
  
  // Skip ignored files
  if (shouldIgnore(filePath)) {
    log('DEBUG', `Ignored: ${relative} (${event})`);
    return;
  }
  
  // Skip .git directory
  if (relative.startsWith('.git/')) return;
  
  log('INFO', `File ${event}: ${relative}`);
  pendingChanges.add(relative);
  triggerSync();
}

// Start watcher
function startWatcher() {
  if (watcher) {
    log('WARN', 'Watcher already running');
    return;
  }
  
  log('INFO', 'Starting file watcher...');
  
  watcher = watch(CONFIG.watchPaths, {
    cwd: REPO_ROOT,
    ignored: CONFIG.ignoredPaths.map(p => p.replace(/^!/, '')),
    ignoreInitial: true,
    persistent: true,
    depth: 10,
    awaitWriteFinish: {
      stabilityThreshold: 500,
      pollInterval: 100,
    },
  });
  
  watcher
    .on('add', (filePath) => onFileChange('added', filePath))
    .on('change', (filePath) => onFileChange('changed', filePath))
    .on('unlink', (filePath) => onFileChange('deleted', filePath))
    .on('addDir', (filePath) => onFileChange('dir_added', filePath))
    .on('unlinkDir', (filePath) => onFileChange('dir_deleted', filePath))
    .on('error', (error) => log('ERROR', `Watcher error: ${error.message}`))
    .on('ready', () => log('INFO', 'File watcher ready'));
  
  // Write PID file
  fs.writeFileSync(PID_FILE, process.pid.toString());

  // Start signal file watcher for Windows pause/resume
  startSignalWatcher();

  log('INFO', 'Git sync service started');
}

// Signal file watcher for Windows pause/resume
function startSignalWatcher() {
  if (fs.existsSync(SIGNAL_FILE)) {
    try { fs.unlinkSync(SIGNAL_FILE); } catch (e) {}
  }

  // Watch the repo root for signal file changes
  const signalWatcher = watch(REPO_ROOT, {
    ignoreInitial: true,
    awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 50 },
  });

  signalWatcher.on('add', (filePath) => {
    if (path.basename(filePath) === '.git-sync-signal') {
      handleSignalFile(filePath);
    }
  });

  signalWatcher.on('change', (filePath) => {
    if (path.basename(filePath) === '.git-sync-signal') {
      handleSignalFile(filePath);
    }
  });

  signalWatcher.on('error', (error) => log('DEBUG', `Signal watcher error: ${error.message}`));
}

function handleSignalFile(filePath) {
  try {
    const signal = fs.readFileSync(filePath, 'utf-8').trim().toUpperCase();
    fs.unlinkSync(filePath); // Clear signal

    if (signal === 'PAUSE') {
      pause();
    } else if (signal === 'RESUME') {
      resume();
    }
  } catch (e) {
    // Ignore signal file errors
  }
}

// Stop watcher
function stopWatcher() {
  if (watcher) {
    watcher.close();
    watcher = null;
  }
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  try { fs.unlinkSync(PID_FILE); } catch (e) {}
  try { fs.unlinkSync(SIGNAL_FILE); } catch (e) {}
  log('INFO', 'Git sync service stopped');
}

// Pause/resume
function pause() {
  isPaused = true;
  const state = loadState();
  state.isPaused = true;
  saveState(state);
  log('INFO', 'Git sync paused');
}

function resume() {
  isPaused = false;
  const state = loadState();
  state.isPaused = false;
  saveState(state);
  log('INFO', 'Git sync resumed');
  // Trigger immediate sync check
  triggerSync();
}

// Load paused state from file (for status command)
function getPausedState() {
  const state = loadState();
  return state.isPaused ?? false;
}

// Check if service is running (for status command)
function isServiceRunning() {
  try {
    if (fs.existsSync(PID_FILE)) {
      const pid = parseInt(fs.readFileSync(PID_FILE, 'utf-8').trim());
      process.kill(pid, 0);
      return true;
    }
  } catch (e) {
    // Process doesn't exist
  }
  return false;
}

// Status command
function showStatus() {
  const state = loadState();
  const status = getGitStatus();
  const unpushed = getUnpushedCommits();
  const remoteCommits = getRemoteCommits();
  const branch = getCurrentBranch();
  const running = isServiceRunning();

  console.log('\n=== Git Sync Status ===');
  console.log(`Branch: ${branch}`);
  console.log(`Paused: ${state.isPaused ? 'YES' : 'NO'}`);
  console.log(`Running: ${running ? 'YES' : 'NO'}`);
  console.log(`Last Push: ${state.lastPush || 'Never'}`);
  console.log(`Pending Changes: ${status.length}`);
  console.log(`Unpushed Commits: ${unpushed.length}`);
  console.log(`Remote Commits Ahead: ${remoteCommits.length}`);
  console.log(`Diverged: ${hasDiverged() ? 'YES - MANUAL INTERVENTION NEEDED' : 'NO'}`);
  
  if (status.length > 0) {
    console.log('\nPending files:');
    status.forEach(s => console.log(`  ${s}`));
  }
  
  if (unpushed.length > 0) {
    console.log('\nUnpushed commits:');
    unpushed.forEach(c => console.log(`  ${c}`));
  }
  
  if (remoteCommits.length > 0) {
    console.log('\nRemote commits not locally:');
    remoteCommits.forEach(c => console.log(`  ${c}`));
  }
  
  console.log('');
}

// Check if another instance is running
function checkExistingInstance() {
  try {
    if (fs.existsSync(PID_FILE)) {
      const pid = parseInt(fs.readFileSync(PID_FILE, 'utf-8').trim());
      // Try to send signal 0 to check if process exists
      try {
        process.kill(pid, 0);
        return pid;
      } catch (e) {
        // Process doesn't exist, stale PID file
        fs.unlinkSync(PID_FILE);
      }
    }
  } catch (e) {
    // Ignore
  }
  return null;
}

// Main
async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'start';
  
  if (!isGitRepo()) {
    log('ERROR', 'Not a git repository');
    process.exit(1);
  }
  
  const existingPid = checkExistingInstance();
  
  switch (command) {
    case 'start':
      if (existingPid) {
        log('ERROR', `Git sync already running (PID: ${existingPid})`);
        process.exit(1);
      }
      loadState(); // Load paused state
      startWatcher();
      // Keep process alive
      process.stdin.resume();
      break;
      
    case 'stop':
      if (!existingPid) {
        log('INFO', 'Git sync not running');
        process.exit(0);
      }
      // Send signal to existing process
      try {
        process.kill(existingPid, 'SIGTERM');
        log('INFO', `Stopped git sync (PID: ${existingPid})`);
      } catch (e) {
        log('ERROR', `Failed to stop: ${e.message}`);
      }
      break;
      
    case 'pause':
      if (!existingPid) {
        log('INFO', 'Git sync not running');
        process.exit(0);
      }
      try {
        fs.writeFileSync(SIGNAL_FILE, 'PAUSE');
        log('INFO', 'Pause signal sent');
      } catch (e) {
        log('ERROR', `Failed to pause: ${e.message}`);
      }
      break;

    case 'resume':
      if (!existingPid) {
        log('INFO', 'Git sync not running');
        process.exit(0);
      }
      try {
        fs.writeFileSync(SIGNAL_FILE, 'RESUME');
        log('INFO', 'Resume signal sent');
      } catch (e) {
        log('ERROR', `Failed to resume: ${e.message}`);
      }
      break;
      
    case 'status':
      showStatus();
      break;
      
    case 'sync':
      await performSync();
      break;
      
    default:
      console.log(`
Usage: node scripts/git-sync.js <command>

Commands:
  start    - Start the git sync service (default)
  stop     - Stop the git sync service
  pause    - Pause synchronization
  resume   - Resume synchronization
  status   - Show current status
  sync     - Perform a one-time sync

The service watches for file changes, debounces for ${CONFIG.debounceMs}ms,
then automatically stages, commits, and pushes to ${CONFIG.remote}/${CONFIG.branch}.
      `);
  }
}

// Handle signals for graceful shutdown
process.on('SIGTERM', () => {
  log('INFO', 'Received SIGTERM, shutting down...');
  stopWatcher();
  process.exit(0);
});

process.on('SIGINT', () => {
  log('INFO', 'Received SIGINT, shutting down...');
  stopWatcher();
  process.exit(0);
});

// Note: SIGUSR1/SIGUSR2 not available on Windows
// Use alternative IPC for pause/resume on Windows

main().catch(err => {
  log('ERROR', `Fatal error: ${err.message}`);
  process.exit(1);
});