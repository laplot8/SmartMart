import { api } from '../../../services/api/httpClient';

export type NotificationTarget = 'user' | 'seller' | 'admin';

export interface ApiNotification {
  _id: string;
  title: string;
  body: string;
  type: 'order' | 'refund' | 'seller' | 'system' | 'promotion' | 'shipping' | 'withdrawal' | 'report';
  target: NotificationTarget;
  targetId: string;
  status: 'unread' | 'read' | 'archived';
  data?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface MappedNotification {
  id: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  timestamp: number;
  date: string;
  time: string;
  raw: ApiNotification;
}

const formatDate = (iso: string): string => {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric',
  });
};

const formatTime = (iso: string): string => {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric', minute: '2-digit', hour12: true,
  });
};

export const mapNotification = (n: ApiNotification): MappedNotification => ({
  id: n._id,
  title: n.title,
  body: n.body,
  type: n.type,
  read: n.status === 'read',
  timestamp: new Date(n.createdAt).getTime(),
  date: formatDate(n.createdAt),
  time: formatTime(n.createdAt),
  raw: n,
});

export const notificationApi = {
  // `target` scopes every one of these calls to one role-partition of the
  // caller's own notifications (customer Home vs Seller dashboard vs Admin
  // dashboard all share the same targetId for a multi-role account) — never
  // omit it, or list/mark-all/delete-all will bleed across the other roles'
  // notifications too.
  list: async (params?: {
    page?: number;
    limit?: number;
    target?: NotificationTarget;
  }): Promise<{
    success: boolean;
    data: {
      notifications: ApiNotification[];
      unreadCount: number;
      pagination: { page: number; limit: number; total: number; pages: number };
    };
  }> => {
    const response = await api.get('/notifications', { params });
    return response.data;
  },

  // `target` is optional here — the backend only uses it to scope which of
  // the caller's own role-partitions to search, and `_id` alone already
  // uniquely identifies a notification. This lets a push-notification tap
  // mark itself read without first having to know which role it belongs to.
  markRead: async (
    id: string,
    target?: NotificationTarget,
  ): Promise<{ success: boolean; data: { notification: ApiNotification } }> => {
    const response = await api.put(`/notifications/${id}/read`, undefined, {
      params: target ? { target } : undefined,
    });
    return response.data;
  },

  markAllRead: async (target: NotificationTarget): Promise<{ success: boolean; message: string }> => {
    const response = await api.put('/notifications/read-all', undefined, { params: { target } });
    return response.data;
  },

  remove: async (id: string, target: NotificationTarget): Promise<{ success: boolean; message: string }> => {
    const response = await api.delete(`/notifications/${id}`, { params: { target } });
    return response.data;
  },

  removeAll: async (target: NotificationTarget): Promise<{ success: boolean; message: string }> => {
    const response = await api.delete('/notifications', { params: { target } });
    return response.data;
  },

  registerDevice: async (token: string): Promise<{ success: boolean; message: string }> => {
    const response = await api.post('/notifications/register-device', { token });
    return response.data;
  },

  unregisterDevice: async (token: string): Promise<{ success: boolean; message: string }> => {
    const response = await api.post('/notifications/unregister-device', { token });
    return response.data;
  },
};
