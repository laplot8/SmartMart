import { useCallback, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';

type RefreshFn = () => void | Promise<void>;

/**
 * Manages pull-to-refresh state and guarantees that two refresh requests can
 * never run at the same time. The returned `onRefresh` is safe to pass straight
 * to a `RefreshControl`.
 *
 * Every pull-to-refresh anywhere in the app also re-syncs the session
 * against the backend (current role, suspension, deletion) alongside the
 * screen's own refresh — so a role change or suspension applied by an admin
 * while this device was already logged in takes effect on the next reload,
 * not only once the access token happens to expire.
 */
export const useRefresh = (onRefresh: RefreshFn) => {
  const [refreshing, setRefreshing] = useState(false);
  const isRefreshingRef = useRef(false);
  const { refreshProfile } = useAuth();

  const handleRefresh = useCallback(async () => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    setRefreshing(true);
    try {
      await Promise.all([onRefresh(), refreshProfile()]);
    } finally {
      setRefreshing(false);
      isRefreshingRef.current = false;
    }
  }, [onRefresh, refreshProfile]);

  return { refreshing, onRefresh: handleRefresh, setRefreshing };
};
