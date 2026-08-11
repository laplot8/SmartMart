import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
  ReactNode,
} from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { isApiReachable } from '../services/api/httpClient';

export type ConnectivityStatus = 'online' | 'device-offline' | 'server-unreachable';

interface ConnectivityContextType {
  status: ConnectivityStatus;
  isOffline: boolean;
}

const ConnectivityContext = createContext<ConnectivityContextType | undefined>(undefined);

const PROBE_INTERVAL_MS = 8000;

/**
 * Tracks connectivity at two levels — the device's network state (NetInfo)
 * and whether the SmartMart API actually answers its health endpoint. This is
 * what powers the global banner: "No internet connection" when the device is
 * offline, "Can't reach server" when the device is online but the API is not.
 *
 * Probing is conservative: it only polls every few seconds while in a
 * degraded state (to notice recovery), and re-probes on foreground/network
 * changes otherwise. While healthy, no polling happens at all.
 */
export const ConnectivityProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [deviceOnline, setDeviceOnline] = useState<boolean | null>(null);
  const [apiReachable, setApiReachable] = useState<boolean | null>(null);
  const probingRef = useRef(false);
  const mountedRef = useRef(true);

  const probeApi = useCallback(async () => {
    if (probingRef.current) return;
    probingRef.current = true;
    try {
      const reachable = await isApiReachable();
      if (mountedRef.current) {
        setApiReachable(reachable);
      }
    } finally {
      probingRef.current = false;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = state.isConnected !== false && state.isInternetReachable !== false;
      setDeviceOnline(online);
    });
    return () => {
      mountedRef.current = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (deviceOnline === false) {
      setApiReachable(null);
      return;
    }
    probeApi();
    if (apiReachable === false) {
      const interval = setInterval(probeApi, PROBE_INTERVAL_MS);
      return () => clearInterval(interval);
    }
  }, [deviceOnline, apiReachable, probeApi]);

  // Re-probe whenever the app comes back to the foreground.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        probeApi();
      }
    });
    return () => subscription.remove();
  }, [probeApi]);

  const value = useMemo<ConnectivityContextType>(() => {
    let status: ConnectivityStatus = 'online';
    if (deviceOnline === false) {
      status = 'device-offline';
    } else if (deviceOnline === true && apiReachable === false) {
      status = 'server-unreachable';
    }
    return { status, isOffline: status !== 'online' };
  }, [deviceOnline, apiReachable]);

  return <ConnectivityContext.Provider value={value}>{children}</ConnectivityContext.Provider>;
};

export const useConnectivity = (): ConnectivityContextType => {
  const ctx = useContext(ConnectivityContext);
  if (!ctx) throw new Error('useConnectivity must be used within a ConnectivityProvider');
  return ctx;
};
