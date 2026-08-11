import { isNetworkError } from './logger';

/**
 * Global last-resort guard: patches console.error so that an axios
 * network-level error can never surface as a red LogBox error from ANY code
 * path — not just the ones that go through the logger. Screens and services
 * that log errors directly with console.error (HomeScreen, FCM, etc.) would
 * otherwise bypass the logger's filter and re-pollute the console every time
 * the device is offline or the server is unreachable.
 *
 * Imported FIRST from the app entry point (index.js) so the patch is in
 * place before any module can log anything.
 */
const originalError = console.error;

console.error = (...args: unknown[]) => {
  if (args.some((arg) => isNetworkError(arg))) {
    if (__DEV__) {
      console.log('[SmartMart] [network]', ...args);
    }
    return;
  }
  originalError(...args);
};
