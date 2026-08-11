import axios from 'axios';

const LOG_PREFIX = '[SmartMart]';

/**
 * A network-level failure (no HTTP response at all: offline, server down,
 * host switched) is an expected, self-healing condition in this app — the
 * request layer in httpClient.ts retries with backoff and auto-replays
 * offline requests when connectivity returns. Surfacing every one of those
 * as a red LogBox error would make the console useless, so they are logged
 * as plain dev noise instead of errors.
 */
export const isNetworkError = (err: unknown): boolean =>
  axios.isAxiosError(err) &&
  (!err.response || err.code === 'ERR_NETWORK' || (err as { isNetworkError?: boolean }).isNetworkError === true);

export const logger = {
  log: (message: string, ...args: unknown[]) => {
    if (__DEV__) {
      console.log(`${LOG_PREFIX} ${message}`, ...args);
    }
  },
  error: (message: string, ...args: unknown[]) => {
    if (!__DEV__) return;
    if (args.some((arg) => isNetworkError(arg))) {
      console.log(`${LOG_PREFIX} [network] ${message}`);
      return;
    }
    console.error(`${LOG_PREFIX} ${message}`, ...args);
  },
  warn: (message: string, ...args: unknown[]) => {
    if (__DEV__) {
      console.warn(`${LOG_PREFIX} ${message}`, ...args);
    }
  },
};
