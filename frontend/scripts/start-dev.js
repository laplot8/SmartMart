#!/usr/bin/env node
/**
 * Wraps `react-native start` with a background watcher that keeps
 * `adb reverse` alive for both the API (tcp:3000) and the Metro packager
 * (tcp:8081) for the whole dev session.
 *
 * Metro's own CLI only re-applies its packager reverse tunnel at specific
 * lifecycle points (device connect during `run-android`, app reload) — it
 * does NOT survive a USB re-enumeration (sleep, cable replug, `adb` server
 * restart) that happens *while* Metro is already running. The backend's
 * tcp:3000 tunnel has the exact same limitation and isn't managed by the
 * RN CLI at all. Polling every few seconds and re-issuing the (idempotent)
 * reverse commands means both tunnels self-heal within seconds of any USB
 * drop, instead of silently breaking every request until someone
 * remembers to run `adb reverse` by hand again.
 */
const { execSync, spawn } = require('child_process');
const { writeLanHostFile } = require('./lanHost');

const API_PORT = 3000;
const PACKAGER_PORT = 8081;
const POLL_INTERVAL_MS = 3000;

function hasConnectedDevice() {
  try {
    const out = execSync('adb devices', { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    return out
      .split('\n')
      .slice(1)
      .some((line) => line.trim().endsWith('device'));
  } catch {
    return false;
  }
}

function reapplyReverse() {
  if (!hasConnectedDevice()) return;
  for (const port of [API_PORT, PACKAGER_PORT]) {
    try {
      execSync(`adb reverse tcp:${port} tcp:${port}`, { stdio: 'ignore' });
    } catch {
      // Device was present a moment ago but adb isn't ready yet; next poll retries.
    }
  }
}

let lastLanIp = null;
function refreshLanHostFile() {
  const ip = writeLanHostFile();
  if (ip !== lastLanIp) {
    lastLanIp = ip;
    console.log(ip ? `[start-dev] LAN IP: ${ip}` : '[start-dev] No LAN IP detected');
  }
}

function watch() {
  reapplyReverse();
  refreshLanHostFile();
  setTimeout(watch, POLL_INTERVAL_MS);
}

watch();

const metro = spawn('npx', ['react-native', 'start'], { stdio: 'inherit', shell: true });
metro.on('exit', (code) => process.exit(code ?? 0));
