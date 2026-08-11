import { FilterQuery, UpdateQuery } from 'mongoose';
import {
  Notification,
  INotification,
  NotificationType,
  NotificationTarget,
} from '../../../models/Notification';
import { User } from '../../../models/User';

export const findNotifications = async (
  filter: FilterQuery<INotification>,
  skip: number,
  limitNum: number,
) => {
  return Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean();
};

export const countNotifications = async (filter: FilterQuery<INotification>): Promise<number> => {
  return Notification.countDocuments(filter);
};

export const findAndUpdateNotification = async (
  filter: FilterQuery<INotification>,
  update: UpdateQuery<INotification>,
) => {
  return Notification.findOneAndUpdate(filter, update, { new: true }).exec();
};

export const updateManyNotifications = async (
  filter: FilterQuery<INotification>,
  update: UpdateQuery<INotification>,
): Promise<void> => {
  await Notification.updateMany(filter, update).exec();
};

export const deleteOneNotification = async (
  filter: FilterQuery<INotification>,
): Promise<boolean> => {
  const result = await Notification.deleteOne(filter).exec();
  return result.deletedCount > 0;
};

export const deleteManyNotifications = async (
  filter: FilterQuery<INotification>,
): Promise<void> => {
  await Notification.deleteMany(filter).exec();
};

export const addFcmToken = async (userId: string, token: string): Promise<void> => {
  await User.findByIdAndUpdate(userId, { $addToSet: { fcmTokens: token } }).exec();
};

export const removeFcmToken = async (userId: string, token: string): Promise<void> => {
  await User.findByIdAndUpdate(userId, { $pull: { fcmTokens: token } }).exec();
};

export const createNotification = async (data: {
  title: string;
  body: string;
  type: NotificationType;
  target: NotificationTarget;
  targetId: string;
  senderId?: string;
  data?: Record<string, unknown>;
}) => {
  return Notification.create({
    title: data.title,
    body: data.body,
    type: data.type,
    target: data.target,
    targetId: data.targetId,
    senderId: data.senderId,
    data: data.data || {},
  });
};

export const findUserFcmTokens = async (userId: string) => {
  return User.findById(userId).lean().select('fcmTokens');
};
