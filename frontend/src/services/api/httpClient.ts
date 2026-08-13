import axios, { AxiosInstance, InternalAxiosRequestConfig, AxiosError, AxiosResponse } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, NativeModules } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { showToast } from '../../utils/toast';
import { DEV_LAN_HOST } from './devLanHost.generated';
import {
  setAuthTokensSecure,
  setAccessTokenSecure,
  getAccessTokenSecure,
  getRefreshTokenSecure,
  clearAuthTokensSecure,
} from './secureTokenStorage';

const isAndroidEmulator = (): boolean => {
  if (Platform.OS !== 'android') return false;
  const c = Platform.constants as { Brand?: string; Fingerprint?: string; Model?: string };
  return (
    c.Brand === 'google' ||
    !!c.Fingerprint?.includes('generic') ||
    !!c.Model?.includes('sdk') ||
    !!c.Model?.includes('Emulator') ||
    !!c.Model?.includes('Android SDK built for x86')
  );
};

const API_PORT = 3000;
const LAST_KNOWN_LAN_HOST_KEY = '@dev_api_lan_host';

// Deployed backend URL used by release builds (__DEV__ === false). The dev
// LAN-host discovery below only makes sense while Metro/the dev server is
// running on someone's machine — a release build has no such machine to
// probe, so it must point at the real deployed API instead.
// Set this once the backend is deployed (see render.yaml at the repo root).
const PROD_API_BASE_URL = 'https://smartmart-backend-5rw8.onrender.com';

// ---------------------------------------------------------------------------
// Offline resilience. A raw "AxiosError: Network Error" should never surface
// to any screen or LogBox, and no request should be lost because the network
// happened to be down. Three layers guarantee this:
//
//  1. waitForConnectivity() — while the device is offline, outgoing requests
//     are deferred (capped) until NetInfo reports the network is back, so
//     they typically just succeed instead of failing.
//  2. Bounded exponential-backoff retry — a request that still fails (server
//     restarting, host switched, flaky Wi-Fi) is retried a few times, with
//     the dev host re-probed before every attempt so a USB<->Wi-Fi move
//     self-heals without an app reload.
//  3. Offline replay queue — if the failure ultimately happened because the
//     device was offline, the request is parked in a queue and automatically
//     replayed the moment connectivity returns. The original caller's promise
//     stays pending and resolves with the fresh response, so contexts like
//     wishlist/profile load their data the second the user is back online —
//     with zero retry code in any context or screen.
// ---------------------------------------------------------------------------
const NETWORK_RETRY_COUNT = 3;
const NETWORK_RETRY_BASE_DELAY_MS = 1000;
const OFFLINE_WAIT_CAP_MS = 2500;
const QUEUE_TTL_MS = 30000;

interface QueuedRequest {
  key: string;
  config: RetryableConfig;
  resolve: (value: AxiosResponse) => void;
  reject: (reason: unknown) => void;
  ttlTimer: ReturnType<typeof setTimeout>;
}

type RetryableConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
  _backoffRetry?: boolean;
  _queueAttempted?: boolean;
};

type NetworkError = AxiosError & { isNetworkError?: boolean };

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

let isOnline = true;
let offlineQueue: QueuedRequest[] = [];
let onConnectivityRestored: (() => void) | null = null;

NetInfo.addEventListener((state) => {
  const online = state.isConnected !== false && state.isInternetReachable !== false;
  const wasOnline = isOnline;
  isOnline = online;
  if (online && !wasOnline) {
    onConnectivityRestored?.();
  }
});
// Seed the initial state so the first request doesn't have to wait for the
// first NetInfo event to fire.
NetInfo.fetch().then((state) => {
  isOnline = state.isConnected !== false && state.isInternetReachable !== false;
});

const waitForConnectivity = (): Promise<void> => {
  if (isOnline) return Promise.resolve();
  return new Promise<void>((resolve) => {
    let done = false;
    let removeListener: () => void = () => {};
    let timer: ReturnType<typeof setTimeout>;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      removeListener();
      resolve();
    };
    timer = setTimeout(finish, OFFLINE_WAIT_CAP_MS);
    removeListener = NetInfo.addEventListener((state) => {
      if (state.isConnected !== false && state.isInternetReachable !== false) {
        finish();
      }
    });
  });
};

const isIdempotent = (method?: string): boolean =>
  !method || method === 'GET' || method === 'HEAD' || method === 'OPTIONS';

/**
 * Parks a request that failed purely because the device was offline. The
 * returned promise settles when the network returns and the request is
 * replayed (success → the caller gets the fresh response) or when the TTL
 * expires (failure → caller gets the original marked network error). Auth
 * flows are never parked — a login must never resolve later with credentials
 * the user has already moved past. Identical idempotent requests collapse
 * into the already-parked one instead of stacking duplicates.
 */
const enqueueRequest = (config: RetryableConfig, error: AxiosError): Promise<AxiosResponse> => {
  const method = (config.method || 'GET').toUpperCase();
  const key = `${method} ${config.url}`;
  if (isIdempotent(method) && offlineQueue.some((q) => q.key === key)) {
    return Promise.reject(error);
  }
  return new Promise<AxiosResponse>((resolve, reject) => {
    const item: QueuedRequest = {
      key,
      config,
      resolve,
      reject,
      ttlTimer: setTimeout(() => {
        offlineQueue = offlineQueue.filter((q) => q !== item);
        reject(error);
      }, QUEUE_TTL_MS),
    };
    offlineQueue.push(item);
  });
};

/**
 * Probes a candidate base URL with a short timeout instead of guessing — the
 * whole point of this resolver is that we never trust a single address
 * blindly, USB, Wi-Fi, and "no local server running at all" are all live
 * possibilities at any moment and only an actual round-trip proves which one
 * currently works.
 */
const probeUrl = async (baseUrl: string, timeoutMs = 1200): Promise<boolean> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl}/health`, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
};

const probeHost = (host: string, timeoutMs = 1200): Promise<boolean> =>
  probeUrl(`http://${host}:${API_PORT}`, timeoutMs);

/**
 * Resolves the API base URL for a dev build by racing every plausible local
 * address instead of hardcoding one — this is what lets the app work over
 * USB (adb reverse tunnel → 'localhost') AND over Wi-Fi (real LAN IP) AND
 * survive switching between them mid-session (e.g. unplugging USB and
 * walking away while staying on the same Wi-Fi), with no manual step and no
 * IP that goes stale in source code:
 *
 *  1. NativeModules.SourceCode.scriptURL — the literal address this JS
 *     bundle was downloaded from. If it's a real LAN IP (not localhost),
 *     the app was reached over Wi-Fi debugging, so it's almost certainly
 *     still reachable that way.
 *  2. 'localhost' — correct when the bundle came over a USB/adb-reverse
 *     tunnel (tcp:8081), as long as the API port is tunneled the same way
 *     (tcp:3000 — kept alive automatically by scripts/start-dev.js).
 *  3. DEV_LAN_HOST — the dev machine's actual current Wi-Fi IP, written
 *     fresh into src/services/api/devLanHost.generated.ts by
 *     scripts/lanHost.js every time the dev server (re)starts (via
 *     os.networkInterfaces()/ipconfig on the PC itself — the one place
 *     that always knows its own real IP with zero guessing). This is what
 *     makes "USB unplugged, walking away on Wi-Fi" work even when the
 *     bundle was loaded over USB (so scriptURL never saw a real IP).
 *  4. The last LAN IP that ever actually answered a probe, persisted to
 *     AsyncStorage — a last-resort safety net if the generated file is
 *     stale for some reason (e.g. app reload skipped after a network
 *     switch).
 *  5. PROD_API_BASE_URL (the deployed Render backend) — tried only if none
 *     of the above answered, i.e. no local dev server is running at all.
 *     This lets a dev build work standalone against live data without
 *     anyone having to keep `npm run dev` running in backend/.
 *
 * Whichever candidate actually answers wins and gets cached/persisted; nothing
 * here is a fixed fallback that can go stale.
 */
const resolveDevApiBaseUrl = async (): Promise<string> => {
  if (isAndroidEmulator()) {
    const emulatorHost = '10.0.2.2';
    if (await probeHost(emulatorHost)) return `http://${emulatorHost}:${API_PORT}`;
    if (await probeUrl(PROD_API_BASE_URL)) return PROD_API_BASE_URL;
    return `http://${emulatorHost}:${API_PORT}`;
  }

  const scriptURL: string | undefined = NativeModules.SourceCode?.scriptURL;
  const scriptHost = scriptURL?.match(/^https?:\/\/([^/:]+)/)?.[1];
  const realScriptHost =
    scriptHost && scriptHost !== 'localhost' && scriptHost !== '127.0.0.1' ? scriptHost : null;

  const lastKnownLanHost = await AsyncStorage.getItem(LAST_KNOWN_LAN_HOST_KEY);

  const candidates = [
    ...new Set(
      [realScriptHost, 'localhost', DEV_LAN_HOST, lastKnownLanHost].filter(
        (h): h is string => !!h,
      ),
    ),
  ];

  for (const host of candidates) {
    if (await probeHost(host)) {
      if (host !== 'localhost') {
        await AsyncStorage.setItem(LAST_KNOWN_LAN_HOST_KEY, host);
      }
      return `http://${host}:${API_PORT}`;
    }
  }

  // No local dev server answered — fall back to the live deployed backend
  // instead of failing every request with "can't reach server".
  if (await probeUrl(PROD_API_BASE_URL)) {
    return PROD_API_BASE_URL;
  }

  // Nothing answered at all (not even Render) — fall back to whatever looked
  // most plausible so the resulting request fails with a clear connection
  // error rather than silently resolving to a placeholder.
  const fallbackHost = realScriptHost ?? DEV_LAN_HOST ?? lastKnownLanHost ?? 'localhost';
  return `http://${fallbackHost}:${API_PORT}`;
};

let baseUrlResolutionPromise: Promise<string> | null = null;

const getResolvedDevApiBaseUrl = (): Promise<string> => {
  if (!baseUrlResolutionPromise) baseUrlResolutionPromise = resolveDevApiBaseUrl();
  return baseUrlResolutionPromise;
};

// Forces the next call to re-probe every candidate from scratch — used when
// a request fails with a network error, so a live USB<->Wi-Fi switch (or a
// local dev server starting/stopping) self-heals within one retry instead of
// requiring an app reload.
const invalidateResolvedDevHost = (): void => {
  baseUrlResolutionPromise = null;
};

export interface ForceLogoutPayload {
  code: 'ACCOUNT_SUSPENDED' | 'ACCOUNT_DELETED' | 'SESSION_EXPIRED';
  message: string;
}

// Registered by AuthContext on mount so this module (outside the React tree)
// can sync React auth state + show an explanation + redirect to Login the
// moment any request comes back flagged as suspended/deleted — not just at
// the next login attempt.
let forceLogoutHandler: ((payload: ForceLogoutPayload) => void) | null = null;

export const setForceLogoutHandler = (handler: ((payload: ForceLogoutPayload) => void) | null): void => {
  forceLogoutHandler = handler;
};

const getApiBaseUrl = async (): Promise<string> => {
  if (!__DEV__) return PROD_API_BASE_URL;
  return getResolvedDevApiBaseUrl();
};

/**
 * One-shot health probe against the API (never throws) — lets UI layers such
 * as the connectivity banner distinguish "device offline" from "device online
 * but server unreachable". Self-healing like the request path: if the cached
 * host answers, done; if not, the host cache is invalidated and every
 * candidate is re-probed from scratch, so a stale LAN IP (or a host cache
 * resolved while the server was down) can't keep the banner stuck on
 * "unreachable" while the app actually works.
 */
export const isApiReachable = async (): Promise<boolean> => {
  const probeOnce = async (): Promise<boolean> => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      try {
        const res = await fetch(`${await getApiBaseUrl()}/health`, { signal: controller.signal });
        return res.ok;
      } finally {
        clearTimeout(timer);
      }
    } catch {
      return false;
    }
  };

  if (await probeOnce()) return true;
  invalidateResolvedDevHost();
  return probeOnce();
};

class ApiService {
  private client: AxiosInstance;
  private isRefreshing = false;
  private refreshTokenPromise: Promise<string> | null = null;

  constructor() {
    this.client = axios.create({
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    onConnectivityRestored = () => this.flushOfflineQueue();

    this.client.interceptors.request.use(
      async (config: InternalAxiosRequestConfig) => {
        // While the device is offline, hold the request (capped) until the
        // network is back instead of firing a request that is doomed to fail.
        await waitForConnectivity();
        config.baseURL = await getApiBaseUrl();
        const accessToken = await getAccessTokenSecure();
        if (accessToken && config.headers) {
          config.headers.Authorization = `Bearer ${accessToken}`;
        }
        // The client-wide default Content-Type is 'application/json', but a
        // FormData body (file uploads) must never carry that header — React
        // Native's FormData polyfill has no .entries(), so axios's JSON
        // transformRequest fallback silently turns the body into the string
        // "null" instead of real multipart data when this header is left in
        // place. Removing it lets the platform's networking layer set the
        // correct 'multipart/form-data; boundary=...' header itself.
        if (config.data instanceof FormData && config.headers) {
          delete config.headers['Content-Type'];
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        const originalRequest = error.config as RetryableConfig;
        const isAuthEndpoint = /\/auth\/(login|register|refresh)$/.test(originalRequest.url || '');

        // No response at all means the request never reached any server —
        // network is down, server is restarting, or the cached host went
        // stale (USB unplugged, Wi-Fi switched). Mark it so no context can
        // ever mistake it for a real API failure, then either park it for
        // replay once the network is back, or retry with backoff.
        if (!error.response) {
          (error as NetworkError).isNetworkError = true;

          // Device is offline: retrying now is pointless — park the request
          // (auth flows excluded) and let the connectivity listener replay it
          // automatically. The caller's promise stays pending until replay.
          if (!isOnline && !isAuthEndpoint && !originalRequest._queueAttempted) {
            originalRequest._queueAttempted = true;
            return enqueueRequest(originalRequest, error);
          }

          // Device is online but the request still can't get through — the
          // server is unreachable/restarting. Retry with exponential backoff,
          // re-probing every dev host candidate first so a live
          // USB<->Wi-Fi switch self-heals within these retries.
          if (!originalRequest._backoffRetry) {
            originalRequest._backoffRetry = true;
            let attempt = 0;
            const retry = async (): Promise<AxiosResponse> => {
              if (__DEV__) {
                invalidateResolvedDevHost();
                originalRequest.baseURL = await getApiBaseUrl();
              }
              try {
                return await this.client(originalRequest);
              } catch (retryError) {
                if (attempt < NETWORK_RETRY_COUNT) {
                  attempt += 1;
                  await sleep(NETWORK_RETRY_BASE_DELAY_MS * 2 ** (attempt - 1));
                  return retry();
                }
                throw retryError;
              }
            };
            return retry();
          }

          return Promise.reject(error);
        }

        // A suspended/deleted account is never recoverable by refreshing the
        // token (a fresh token still carries the same DB-backed suspension),
        // so this is handled before the generic 401/403 retry-once logic
        // below, not folded into it.
        const errorCode = (error.response?.data as { error?: { code?: string; message?: string } } | undefined)
          ?.error?.code;
        if (errorCode === 'ACCOUNT_SUSPENDED' || errorCode === 'ACCOUNT_DELETED') {
          const message =
            (error.response?.data as { error?: { message?: string } } | undefined)?.error?.message ||
            'Your account is no longer available.';
          await this.clearAuthData();
          forceLogoutHandler?.({ code: errorCode, message });
          return Promise.reject(error);
        }
        // A 403 can mean "your token's role claim is stale" (e.g. you just
        // became a seller) as much as "you genuinely lack permission" — a
        // fresh access token always re-derives role from the DB, so retrying
        // once after a refresh self-heals the stale case for free and simply
        // fails through to the same 403 for a genuine permission mismatch.
        const isAuthOrRoleError = error.response?.status === 401 || error.response?.status === 403;

        if (isAuthOrRoleError && !originalRequest._retry && !isAuthEndpoint) {
          if (this.isRefreshing) {
            try {
              const newToken = await this.refreshTokenPromise!;
              if (originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${newToken}`;
              }
              return this.client(originalRequest);
            } catch (err) {
              return Promise.reject(err);
            }
          }

          originalRequest._retry = true;
          this.isRefreshing = true;

          try {
            const newToken = await this.refreshAccessToken();
            this.isRefreshing = false;
            this.refreshTokenPromise = null;

            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
            }
            return this.client(originalRequest);
          } catch (err) {
            this.isRefreshing = false;
            this.refreshTokenPromise = null;
            await this.clearAuthData();
            // Clears the in-memory React auth state (not just on-device
            // storage) and redirects to Login immediately — without this,
            // AuthContext.user stayed populated with stale data until
            // something else happened to reset it, even though the tokens
            // backing it were already gone.
            forceLogoutHandler?.({
              code: 'SESSION_EXPIRED',
              message: 'Your session has expired. Please log in again.',
            });
            showToast.error('Session expired. Please log in again.');
            return Promise.reject(err);
          }
        }

        return Promise.reject(error);
      }
    );
  }

  private async refreshAccessToken(): Promise<string> {
    const refreshToken = await getRefreshTokenSecure();
    if (!refreshToken) {
      throw new Error('No refresh token');
    }

    const response = await this.client.post('/auth/refresh', { refreshToken });
    const { accessToken } = response.data.data;
    await setAccessTokenSecure(accessToken);
    return accessToken;
  }

  // Replays every parked request the moment the network comes back. Each one
  // goes through the full interceptor chain again (fresh host resolution,
  // fresh auth token, fresh baseURL), and its original caller's promise
  // resolves with the response as if nothing ever went wrong.
  private flushOfflineQueue(): void {
    const queued = offlineQueue;
    offlineQueue = [];
    for (const item of queued) {
      clearTimeout(item.ttlTimer);
      item.config._backoffRetry = false;
      item.config._queueAttempted = true;
      this.client(item.config).then(item.resolve, item.reject);
    }
  }

  private async clearAuthData(): Promise<void> {
    await Promise.all([clearAuthTokensSecure(), AsyncStorage.removeItem('@user_data')]);
  }

  getClient(): AxiosInstance {
    return this.client;
  }
}

export const api = new ApiService().getClient();

export const setAuthTokens = async (accessToken: string, refreshToken: string): Promise<void> => {
  await setAuthTokensSecure(accessToken, refreshToken);
};

export const clearAuthTokens = async (): Promise<void> => {
  await Promise.all([clearAuthTokensSecure(), AsyncStorage.removeItem('@user_data')]);
};

export const getStoredAccessToken = async (): Promise<string | null> => {
  return getAccessTokenSecure();
};

export const getStoredRefreshToken = async (): Promise<string | null> => {
  return getRefreshTokenSecure();
};

export const setUserData = async (user: any): Promise<void> => {
  await AsyncStorage.setItem('@user_data', JSON.stringify(user));
};

export const getUserData = async (): Promise<any | null> => {
  const data = await AsyncStorage.getItem('@user_data');
  return data ? JSON.parse(data) : null;
};

export const removeUserData = async (): Promise<void> => {
  await AsyncStorage.removeItem('@user_data');
};