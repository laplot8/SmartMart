import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { notificationApi, mapNotification, MappedNotification, ApiNotification } from '../features/notifications/api/notificationApi';
import { resolveNotificationTarget } from '../features/notifications/utils/resolveNotificationTarget';
import { logger } from '../utils/logger';
import { useAuth } from './AuthContext';

// Fire-and-forget with bounded retries, mirroring NotificationsListView's
// callWithRetry — a markRead call that fails on a flaky connection is
// retried a few times so the server (and therefore the badge count on next
// fetch) converges with the optimistic local state set immediately below.
const callWithRetry = (call: () => Promise<unknown>, attempts = 3): void => {
  call().catch((e) => {
    logger.error('NotificationContext: notification update failed', e);
    if (attempts > 1) {
      setTimeout(() => callWithRetry(call, attempts - 1), 2000);
    }
  });
};

export interface NotificationAction {
  label: string;
  screen: string;
  params?: Record<string, unknown>;
}

export interface OrderNotification {
  id: string;
  orderId?: string;
  date: string;
  time: string;
  timestamp: number;
  read: boolean;
  summary: string;
  title?: string;
  message?: string;
  displayTime?: string;
  /** Short label shown next to the timestamp — e.g. "Order", "Refund", "Profile". */
  category?: string;
  /** Contextual CTA(s) shown in the detail sheet — e.g. "Track Order" + "View Order". */
  actions?: NotificationAction[];
}

interface NotificationContextType {
  notifications: OrderNotification[];
  loading: boolean;
  error: boolean;
  hasUnread: boolean;
  unreadCount: number;
  addNotification: (
    notification: Omit<
      OrderNotification,
      'id' | 'timestamp' | 'read' | 'summary' | 'displayTime' | 'date' | 'time'
    >,
  ) => void;
  deleteNotification: (id: string) => void;
  deleteAllNotifications: () => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  initializeNotifications: (userId: string) => Promise<void>;
  reloadNotifications: () => Promise<void>;
  loadMoreNotifications: () => Promise<void>;
  hasMoreNotifications: boolean;
  loadingMoreNotifications: boolean;
  clearGuestNotifications: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(
  undefined,
);

const getNotificationsKey = (userId: string) => `@notifications_${userId}`;
const UNREAD_KEY = '@has_unread_notifications';

const generateId = () =>
  `notif_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

const formatTime = (date: Date): string => {
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
};

const formatDate = (date: Date): string => {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

const formatDisplayTime = (timestamp: number): string => {
  const now = new Date();
  const notifDate = new Date(timestamp);
  const diffMs = now.getTime() - notifDate.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return formatTime(notifDate);
  } else if (diffDays === 1) {
    return `Yesterday ${formatTime(notifDate)}`;
  } else {
    const dd = String(notifDate.getDate()).padStart(2, '0');
    const mm = String(notifDate.getMonth() + 1).padStart(2, '0');
    const yyyy = notifDate.getFullYear();
    return `${dd}-${mm}-${yyyy} ${formatTime(notifDate)}`;
  }
};

const buildSummary = (title?: string, message?: string): string =>
  message || title || 'System notification';

// Order-lifecycle events worth "Track Order" + "View Order" CTAs. Cancelled
// orders are deliberately excluded — nothing to track once cancelled.
const TRACKABLE_ORDER_DATA_TYPES = new Set([
  'order_placed',
  'order_shipped',
  'order_delivered',
  'refund',
]);

// Short badge label shown next to the timestamp, by data.type first (more
// specific) and falling back to the notification's top-level type.
const DATA_TYPE_CATEGORY: Record<string, string> = {
  order_placed: 'Order',
  order_shipped: 'Shipped',
  order_delivered: 'Delivered',
  order_cancelled: 'Cancelled',
  refund: 'Refund',
  new_order: 'Order',
  new_review: 'Review',
  low_stock: 'Stock',
  seller_status: 'Seller',
  report_reply: 'Report',
  report_rejected: 'Report',
  welcome: 'Welcome',
  welcome_back: 'Welcome',
  seller_application_rejected: 'Seller',
  seller_application_received: 'Seller',
};
const TOP_LEVEL_TYPE_CATEGORY: Record<string, string> = {
  order: 'Order',
  refund: 'Refund',
  seller: 'Seller',
  system: 'System',
  promotion: 'Promotion',
  shipping: 'Shipping',
  withdrawal: 'Withdrawal',
  report: 'Report',
};

const apiToOrderNotification = (n: MappedNotification): OrderNotification => {
  const data = n.raw.data as
    | { orderId?: string; type?: string; reportId?: string }
    | undefined;
  const orderId = typeof data?.orderId === 'string' ? data.orderId : undefined;
  const canTrack = !!orderId && !!data?.type && TRACKABLE_ORDER_DATA_TYPES.has(data.type);
  const category =
    (data?.type && DATA_TYPE_CATEGORY[data.type]) ||
    TOP_LEVEL_TYPE_CATEGORY[n.raw.type] ||
    'Notification';

  const actions: NotificationAction[] = [];
  if (canTrack) {
    actions.push(
      { label: 'Track Order', screen: 'OrderTracking', params: { orderId } },
      { label: 'View Order', screen: 'MyOrders', params: { orderId } },
    );
  } else {
    // Every other type this account can receive (report replies/rejections,
    // seller application updates, etc.) is routed through the same
    // resolver the push handler and admin/seller lists use, so the "View"
    // CTA here never silently disappears just because this type wasn't
    // special-cased for the order-tracking pair above.
    const resolved = resolveNotificationTarget(data as Record<string, unknown>, { role: 'customer' });
    if (resolved && resolved.stack === 'root' && resolved.screen) {
      actions.push({ label: 'View', screen: resolved.screen, params: resolved.params });
    }
  }

  return {
    id: n.id,
    orderId,
    title: n.title,
    message: n.body,
    date: n.date,
    time: n.time,
    timestamp: n.timestamp,
    read: n.read,
    displayTime: formatDisplayTime(n.timestamp),
    summary: n.body,
    category,
    actions: actions.length ? actions : undefined,
  };
};

// Merge API + locally-stored notifications into one deduped list.
// Content wins from the API, but the *read* flag wins from the local copy:
// the user's mark-as-read is authoritative and must not flip back to unread
// while the backend markRead request is still in flight (or failed silently).
const mergeNotifications = (
  apiList: OrderNotification[],
  localList: OrderNotification[],
): OrderNotification[] => {
  const mergedMap = new Map<string, OrderNotification>();
  for (const n of apiList) mergedMap.set(n.id, n);
  for (const n of localList) {
    const existing = mergedMap.get(n.id);
    mergedMap.set(n.id, existing ? { ...existing, read: n.read } : n);
  }
  return [...mergedMap.values()];
};

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [notifications, setNotifications] = useState<OrderNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string>('guest');
  const [apiPage, setApiPage] = useState(1);
  const [hasMoreNotifications, setHasMoreNotifications] = useState(false);
  const [loadingMoreNotifications, setLoadingMoreNotifications] = useState(false);
  const pendingRef = useRef<OrderNotification[]>([]);
  const { isAuthenticated, user } = useAuth();

  const loadNotifications = useCallback(async (userId: string) => {
    try {
      const stored = await AsyncStorage.getItem(getNotificationsKey(userId));
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      logger.error('NotificationContext: loadNotifications error', e);
      return [];
    }
  }, []);

  const fetchApiNotifications = useCallback(async (page = 1): Promise<{
    data: OrderNotification[];
    failed: boolean;
    hasMore: boolean;
  }> => {
    try {
      const res = await notificationApi.list({ page, limit: 20, target: 'user' });
      return {
        data: res.data.notifications.map((n: ApiNotification) =>
          apiToOrderNotification(mapNotification(n)),
        ),
        failed: false,
        hasMore: res.data.pagination.page < res.data.pagination.pages,
      };
    } catch (e) {
      logger.error('NotificationContext: fetchApiNotifications error', e);
      return { data: [], failed: true, hasMore: false };
    }
  }, []);

  const initializeNotifications = useCallback(
    async (userId: string) => {
      setLoading(true);
      setCurrentUserId(userId);
      const [local, apiResult] = await Promise.all([
        loadNotifications(userId),
        isAuthenticated
          ? fetchApiNotifications(1)
          : Promise.resolve({ data: [], failed: false, hasMore: false }),
      ]);
      setError(apiResult.failed);
      setApiPage(1);
      setHasMoreNotifications(apiResult.hasMore);
      const pending = pendingRef.current;
      pendingRef.current = [];
      const merged = mergeNotifications(apiResult.data, [...pending, ...local]);
      setNotifications(merged);
      setLoading(false);
    },
    [loadNotifications, fetchApiNotifications, isAuthenticated],
  );

  useEffect(() => {
    initializeNotifications(user?.id || 'guest');
  }, [initializeNotifications, user?.id]);

  useEffect(() => {
    if (loading) return;
    AsyncStorage.setItem(
      getNotificationsKey(currentUserId),
      JSON.stringify(notifications),
    ).catch(e => logger.error('NotificationContext: persist notifications error', e));
    const hasUnread = notifications.some(n => !n.read);
    AsyncStorage.setItem(UNREAD_KEY, String(hasUnread)).catch(e => logger.error('NotificationContext: persist unread error', e));
  }, [notifications, currentUserId, loading]);

  const addNotification = useCallback(
    (
      data: Omit<
        OrderNotification,
        'id' | 'timestamp' | 'read' | 'summary' | 'displayTime' | 'date' | 'time'
      >,
    ) => {
      const now = new Date();
      const timestamp = now.getTime();
      const displayTime = formatDisplayTime(timestamp);
      const notification: OrderNotification = {
        ...data,
        id: generateId(),
        timestamp,
        read: false,
        date: formatDate(now),
        time: formatTime(now),
        displayTime,
        summary: buildSummary(data.title, data.message),
      };
      if (loading) {
        pendingRef.current.push(notification);
      } else {
        setNotifications(prev => [notification, ...prev]);
      }
    },
    [loading],
  );

  // Guest notifications are purely local (never synced to the server), and a
  // guest has no access token at all — calling these endpoints for them was
  // always wrong, and the resulting 401 was surfacing a misleading "Session
  // expired" toast for someone who was never logged in to begin with.
  const deleteNotification = useCallback(
    (id: string) => {
      setNotifications(prev => prev.filter(n => n.id !== id));
      if (isAuthenticated) notificationApi.remove(id, 'user').catch(() => {});
    },
    [isAuthenticated],
  );

  const deleteAllNotifications = useCallback(() => {
    setNotifications([]);
    if (isAuthenticated) notificationApi.removeAll('user').catch(() => {});
  }, [isAuthenticated]);

  const markAsRead = useCallback(
    (id: string) => {
      setNotifications(prev =>
        prev.map(n => (n.id === id ? { ...n, read: true } : n)),
      );
      if (isAuthenticated) callWithRetry(() => notificationApi.markRead(id, 'user'));
    },
    [isAuthenticated],
  );

  const markAllAsRead = useCallback(() => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    if (isAuthenticated) callWithRetry(() => notificationApi.markAllRead('user'));
  }, [isAuthenticated]);

  // Called when a guest reaches the Login screen (however they got there) —
  // wipes every notification collected during that guest browsing session,
  // both the persisted bucket and, if still actively viewing as guest, the
  // in-memory list too.
  const clearGuestNotifications = useCallback(async () => {
    await AsyncStorage.removeItem(getNotificationsKey('guest')).catch(e =>
      logger.error('NotificationContext: clearGuestNotifications error', e),
    );
    if (currentUserId === 'guest') {
      setNotifications([]);
    }
  }, [currentUserId]);

  const reloadNotifications = useCallback(async () => {
    const [local, apiResult] = await Promise.all([
      loadNotifications(currentUserId),
      isAuthenticated
        ? fetchApiNotifications(1)
        : Promise.resolve({ data: [], failed: false, hasMore: false }),
    ]);
    setError(apiResult.failed);
    setApiPage(1);
    setHasMoreNotifications(apiResult.hasMore);
    setNotifications(mergeNotifications(apiResult.data, local));
  }, [currentUserId, loadNotifications, fetchApiNotifications, isAuthenticated]);

  // Appends the next page of server notifications instead of replacing the
  // list — a plain reload always resets back to page 1, this is the only
  // path that grows the loaded set further back in time.
  const loadMoreNotifications = useCallback(async () => {
    if (!isAuthenticated || !hasMoreNotifications || loadingMoreNotifications || loading) return;
    setLoadingMoreNotifications(true);
    try {
      const nextPage = apiPage + 1;
      const result = await fetchApiNotifications(nextPage);
      if (!result.failed) {
        setApiPage(nextPage);
        setHasMoreNotifications(result.hasMore);
        setNotifications(prev => {
          const existingIds = new Set(prev.map(n => n.id));
          const additions = result.data.filter(n => !existingIds.has(n.id));
          return [...prev, ...additions];
        });
      }
    } finally {
      setLoadingMoreNotifications(false);
    }
  }, [isAuthenticated, hasMoreNotifications, loadingMoreNotifications, loading, apiPage, fetchApiNotifications]);

  const hasUnread = useMemo(
    () => notifications.some(n => !n.read),
    [notifications],
  );

  const unreadCount = useMemo(
    () => notifications.filter(n => !n.read).length,
    [notifications],
  );

  const value = useMemo(
    () => ({
      notifications,
      loading,
      error,
      hasUnread,
      unreadCount,
      addNotification,
      deleteNotification,
      deleteAllNotifications,
      markAsRead,
      markAllAsRead,
      initializeNotifications,
      reloadNotifications,
      loadMoreNotifications,
      hasMoreNotifications,
      loadingMoreNotifications,
      clearGuestNotifications,
    }),
    [
      notifications,
      loading,
      error,
      hasUnread,
      unreadCount,
      addNotification,
      deleteNotification,
      deleteAllNotifications,
      markAsRead,
      markAllAsRead,
      initializeNotifications,
      reloadNotifications,
      loadMoreNotifications,
      hasMoreNotifications,
      loadingMoreNotifications,
      clearGuestNotifications,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = (): NotificationContextType => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error(
      'useNotifications must be used within a NotificationProvider',
    );
  }
  return context;
};
