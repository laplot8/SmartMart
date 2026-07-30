import { useCallback, useRef, useState } from 'react';

type RefreshFn = () => void | Promise<void>;

/**
 * Manages pull-to-refresh state and guarantees that two refresh requests can
 * never run at the same time. The returned `onRefresh` is safe to pass straight
 * to a `RefreshControl`.
 */
export const useRefresh = (onRefresh: RefreshFn) => {
  const [refreshing, setRefreshing] = useState(false);
  const isRefreshingRef = useRef(false);

  const handleRefresh = useCallback(async () => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
      isRefreshingRef.current = false;
    }
  }, [onRefresh]);

  return { refreshing, onRefresh: handleRefresh, setRefreshing };
};
