import { AppError } from '../../../errors';
import * as notificationRepository from '../repositories/notificationRepository';

export const getNotifications = async (
  userId: string,
  query: { page?: string; limit?: string },
) => {
  const { page = '1', limit = '50' } = query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const filter = { targetId: userId };

  const [notifications, total, unreadCount] = await Promise.all([
    notificationRepository.findNotifications(filter, skip, limitNum),
    notificationRepository.countNotifications(filter),
    notificationRepository.countNotifications({ ...filter, status: 'unread' }),
  ]);

  return {
    notifications,
    unreadCount,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const markAsRead = async (userId: string, notificationId: string) => {
  const notification = await notificationRepository.findAndUpdateNotification(
    { _id: notificationId, targetId: userId },
    { status: 'read' },
  );
  if (!notification) throw new AppError('Notification not found', 404);
  return { notification };
};

export const markAllAsRead = async (userId: string) => {
  await notificationRepository.updateManyNotifications(
    { targetId: userId, status: 'unread' },
    { status: 'read' },
  );
};

export const registerDevice = async (userId: string, token: string) => {
  if (!token) throw new AppError('FCM token is required', 400);
  await notificationRepository.addFcmToken(userId, token);
};

export const unregisterDevice = async (userId: string, token: string) => {
  await notificationRepository.removeFcmToken(userId, token);
};
