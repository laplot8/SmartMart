import { AppError } from '../../../errors';
import * as notificationRepository from '../repositories/notificationRepository';
import { NotificationTarget } from '../../../models/Notification';

const VALID_TARGETS: NotificationTarget[] = ['user', 'seller', 'admin'];

// The same account (one User document) can hold notifications for multiple
// roles at once — a seller who is also a customer gets both 'user'-target
// order updates and 'seller'-target new-order alerts under the same
// targetId. Without also filtering by `target`, the customer Home screen,
// the Seller dashboard, and the Admin dashboard would all show (and
// mark-all/delete-all would all wipe) each other's notifications. `target`
// is client-supplied but never a privilege escalation risk: it only
// selects which of the *caller's own* targetId partitions to operate on.
const parseTarget = (raw: unknown): NotificationTarget | undefined =>
  VALID_TARGETS.includes(raw as NotificationTarget) ? (raw as NotificationTarget) : undefined;

export const getNotifications = async (
  userId: string,
  query: { page?: string; limit?: string; target?: string },
) => {
  const { page = '1', limit = '50' } = query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const target = parseTarget(query.target);
  const filter = { targetId: userId, ...(target ? { target } : {}) };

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

export const markAsRead = async (userId: string, notificationId: string, targetRaw?: string) => {
  const target = parseTarget(targetRaw);
  const notification = await notificationRepository.findAndUpdateNotification(
    { _id: notificationId, targetId: userId, ...(target ? { target } : {}) },
    { status: 'read' },
  );
  if (!notification) throw new AppError('Notification not found', 404);
  return { notification };
};

export const markAllAsRead = async (userId: string, targetRaw?: string) => {
  const target = parseTarget(targetRaw);
  await notificationRepository.updateManyNotifications(
    { targetId: userId, status: 'unread', ...(target ? { target } : {}) },
    { status: 'read' },
  );
};

export const deleteNotification = async (
  userId: string,
  notificationId: string,
  targetRaw?: string,
) => {
  const target = parseTarget(targetRaw);
  const deleted = await notificationRepository.deleteOneNotification({
    _id: notificationId,
    targetId: userId,
    ...(target ? { target } : {}),
  });
  if (!deleted) throw new AppError('Notification not found', 404);
};

export const deleteAllNotifications = async (userId: string, targetRaw?: string) => {
  const target = parseTarget(targetRaw);
  await notificationRepository.deleteManyNotifications({
    targetId: userId,
    ...(target ? { target } : {}),
  });
};

export const registerDevice = async (userId: string, token: string) => {
  if (!token) throw new AppError('FCM token is required', 400);
  await notificationRepository.addFcmToken(userId, token);
};

export const unregisterDevice = async (userId: string, token: string) => {
  await notificationRepository.removeFcmToken(userId, token);
};
