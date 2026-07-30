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
import { formatPrice } from '../utils/format';
import { logger } from '../utils/logger';
import { useAuth } from './AuthContext';

export interface OrderProductInfo {
  name: string;
  quantity: number;
  subtotal: number;
}

export interface OrderNotification {
  id: string;
  orderType: 'Checkout' | 'Buy Now' | 'system';
  orderId?: string;
  products: OrderProductInfo[];
  totalQuantity: number;
  totalBill: number;
  date: string;
  time: string;
  timestamp: number;
  read: boolean;
  summary: string;
  title?: string;
  message?: string;
  displayTime?: string;
  requiresLogin?: boolean;
}

interface NotificationContextType {
  notifications: OrderNotification[];
  loading: boolean;
  hasUnread: boolean;
  unreadCount: number;
  addNotification: (
    notification: Omit<
      OrderNotification,
      'id' | 'timestamp' | 'read' | 'summary' | 'displayTime'
    >,
  ) => void;
  deleteNotification: (id: string) => void;
  deleteAllNotifications: () => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  initializeNotifications: (userId: string) => Promise<void>;
  reloadNotifications: () => Promise<void>;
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

const buildSummary = (
  products: OrderProductInfo[],
  totalBill: number,
  title?: string,
  message?: string,
): string => {
  if (message) return message;
  if (products.length === 0) return title || 'System notification';
  if (products.length === 1) {
    return `${products[0].name} — ${formatPrice(totalBill)}`;
  }
  const names = products.map(p => p.name);
  const last = names.pop();
  return `${names.join(', ')} and ${last} — ${formatPrice(totalBill)}`;
};

const apiToOrderNotification = (n: MappedNotification): OrderNotification => ({
  id: n.id,
  orderType: 'system',
  title: n.title,
  message: n.body,
  products: [],
  totalQuantity: 0,
  totalBill: 0,
  date: n.date,
  time: n.time,
  timestamp: n.timestamp,
  read: n.read,
  displayTime: formatDisplayTime(n.timestamp),
  summary: n.body,
});

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [notifications, setNotifications] = useState<OrderNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string>('guest');
  const pendingRef = useRef<OrderNotification[]>([]);
  const { isAuthenticated } = useAuth();

  const loadNotifications = useCallback(async (userId: string) => {
    try {
      const stored = await AsyncStorage.getItem(getNotificationsKey(userId));
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      logger.error('NotificationContext: loadNotifications error', e);
      return [];
    }
  }, []);

  const fetchApiNotifications = useCallback(async (): Promise<OrderNotification[]> => {
    try {
      const res = await notificationApi.list({ limit: 100 });
      return res.data.notifications.map((n: ApiNotification) =>
        apiToOrderNotification(mapNotification(n)),
      );
    } catch {
      return [];
    }
  }, []);

  const initializeNotifications = useCallback(
    async (userId: string) => {
      setLoading(true);
      setCurrentUserId(userId);
      const [local, api] = await Promise.all([
        loadNotifications(userId),
        isAuthenticated ? fetchApiNotifications() : Promise.resolve([]),
      ]);
      const pending = pendingRef.current;
      pendingRef.current = [];
      const merged = [...pending, ...api, ...local];
      const seen = new Set<string>();
      const deduped = merged.filter(n => {
        if (seen.has(n.id)) return false;
        seen.add(n.id);
        return true;
      });
      setNotifications(deduped);
      setLoading(false);
    },
    [loadNotifications, fetchApiNotifications, isAuthenticated],
  );

  useEffect(() => {
    AsyncStorage.getItem('@current_user_id').then(userId => {
      initializeNotifications(userId || 'guest');
    });
  }, [initializeNotifications]);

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
        'id' | 'timestamp' | 'read' | 'summary' | 'displayTime'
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
        summary: buildSummary(
          data.products,
          data.totalBill,
          data.title,
          data.message,
        ),
      };
      if (loading) {
        pendingRef.current.push(notification);
      } else {
        setNotifications(prev => [notification, ...prev]);
      }
    },
    [loading],
  );

  const deleteNotification = useCallback(
    (id: string) => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    },
    [],
  );

  const deleteAllNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const markAsRead = useCallback(
    (id: string) => {
      setNotifications(prev =>
        prev.map(n => (n.id === id ? { ...n, read: true } : n)),
      );
      notificationApi.markRead(id).catch(() => {});
    },
    [],
  );

  const markAllAsRead = useCallback(() => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    notificationApi.markAllRead().catch(() => {});
  }, []);

  const reloadNotifications = useCallback(async () => {
    const [local, api] = await Promise.all([
      loadNotifications(currentUserId),
      isAuthenticated ? fetchApiNotifications() : Promise.resolve([]),
    ]);
    const merged = [...api, ...local];
    const seen = new Set<string>();
    const deduped = merged.filter(n => {
      if (seen.has(n.id)) return false;
      seen.add(n.id);
      return true;
    });
    setNotifications(deduped);
  }, [currentUserId, loadNotifications, fetchApiNotifications, isAuthenticated]);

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
      hasUnread,
      unreadCount,
      addNotification,
      deleteNotification,
      deleteAllNotifications,
      markAsRead,
      markAllAsRead,
      initializeNotifications,
      reloadNotifications,
    }),
    [
      notifications,
      loading,
      hasUnread,
      unreadCount,
      addNotification,
      deleteNotification,
      deleteAllNotifications,
      markAsRead,
      markAllAsRead,
      initializeNotifications,
      reloadNotifications,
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
