import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { notificationApi, NotificationTarget } from '../features/notifications/api/notificationApi';
import { getReadIds } from '../features/notifications/api/notificationReadState';
import { logger } from '../utils/logger';

/**
 * Dashboard-scoped unread-notification count — fetched on screen focus, not
 * a global always-on subscription. Matches how the seller/admin "Notifications"
 * entry point is only ever a dashboard tile, unlike the customer app where the
 * bell appears across many tabs and needs a real context.
 *
 * `target` must match the dashboard calling this — a multi-role account
 * (e.g. a customer who is also a seller) shares one targetId across roles,
 * so without it the badge would mix in the other roles' unread counts too.
 *
 * The server count is reconciled with locally-persisted read flags so the
 * badge agrees with the notification list's own read state — a notification
 * the user just marked as read (whose backend call may still be in flight or
 * failed) never keeps the badge stuck on a stale count.
 */
export const useUnreadNotificationCount = (target: NotificationTarget) => {
  const [unreadCount, setUnreadCount] = useState(0);

  const refetch = useCallback(async () => {
    try {
      const [localRead, res] = await Promise.all([
        getReadIds(target),
        notificationApi.list({ limit: 100, target }),
      ]);
      // Only subtract locally-read flags for notifications that are actually
      // unread on the server AND were loaded — a mark-as-read that hasn't
      // reached the backend yet (or failed) is exactly what the user did
      // read, so it shouldn't keep the badge stuck. Notifications the user
      // never saw stay counted.
      const locallyReadFromServerUnread = res.data.notifications.filter(
        n => n.status === 'unread' && localRead.has(n._id),
      ).length;
      setUnreadCount(Math.max(0, res.data.unreadCount - locallyReadFromServerUnread));
    } catch (e) {
      logger.error('useUnreadNotificationCount: fetch error', e);
    }
  }, [target]);

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  return { unreadCount, refetch };
};
