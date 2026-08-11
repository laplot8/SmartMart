#!/usr/bin/env node
/**
 * `npm run android` — builds/installs the app against the same self-healing
 * dev server `npm start` uses, instead of the default one-shot packager.
 *
 * A plain `react-native run-android` (the old "android" script: one-shot
 * lanHost.js + one-shot adb reverse + run-android) starts Metro via
 * launchPackager.bat with nobody keeping `adb reverse tcp:3000` alive or
 * devLanHost.generated.ts fresh afterwards. The very first USB
 * re-enumeration or Wi-Fi IP change after that then breaks the API
 * connection until someone remembers to restart Metro through `npm start`
 * instead of `npm run android`. Routing `android` through
 * scripts/start-dev.js's watcher (same as `npm start`) makes a single
 * `npm run android` self-healing for the whole session, with no second
 * terminal to remember.
 */
const path = require('path');
const { spawn } = require('child_process');
const net = require('net');

const PACKAGER_PORT = 8081;

const isPortOpen = (port) =>
  new Promise((resolve) => {
    const socket = net.createConnection(port, '127.0.0.1');
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });

const waitForPort = async (port, timeoutMs = 30000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isPortOpen(port)) return true;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return false;
};

async function main() {
  // If `npm start` is already running in another terminal, reuse its dev
  // server instead of fighting it for the packager port.
  const metroAlreadyRunning = await isPortOpen(PACKAGER_PORT);

  const devServer = metroAlreadyRunning
    ? null
    : spawn('node', [path.join(__dirname, 'start-dev.js')], {
        stdio: 'inherit',
        shell: true,
      });

  if (!metroAlreadyRunning) {
    await waitForPort(PACKAGER_PORT);
  }

  const build = spawn('npx', ['react-native', 'run-android', '--no-packager'], {
    stdio: 'inherit',
    shell: true,
  });

  build.on('exit', (code) => {
    if (code !== 0) process.exitCode = code;
    if (!devServer) {
      // Reused a dev server we don't own — nothing of ours left to keep alive.
      process.exit(process.exitCode ?? 0);
    }
    // Otherwise keep this process (and its dev server child) alive so
    // adb reverse / LAN IP stay self-healing for the rest of the session.
  });

  if (devServer) {
    devServer.on('exit', (code) => process.exit(code ?? 0));
  }
}

main();
