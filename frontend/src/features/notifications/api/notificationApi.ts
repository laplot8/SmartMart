import { api } from '../../../services/api/httpClient';

export interface ApiNotification {
  _id: string;
  title: string;
  body: string;
  type: 'order' | 'refund' | 'seller' | 'system' | 'promotion' | 'shipping';
  target: 'user' | 'seller' | 'admin';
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
  list: async (params?: {
    page?: number;
    limit?: number;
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

  markRead: async (id: string): Promise<{ success: boolean; data: { notification: ApiNotification } }> => {
    const response = await api.put(`/notifications/${id}/read`);
    return response.data;
  },

  markAllRead: async (): Promise<{ success: boolean; message: string }> => {
    const response = await api.put('/notifications/read-all');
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
