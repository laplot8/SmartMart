const LOG_PREFIX = '[SmartMart]';

export const logger = {
  log: (message: string, ...args: unknown[]) => {
    if (__DEV__) {
      console.log(`${LOG_PREFIX} ${message}`, ...args);
    }
  },
  error: (message: string, ...args: unknown[]) => {
    if (__DEV__) {
      console.error(`${LOG_PREFIX} ${message}`, ...args);
    }
  },
  warn: (message: string, ...args: unknown[]) => {
    if (__DEV__) {
      console.warn(`${LOG_PREFIX} ${message}`, ...args);
    }
  },
};
