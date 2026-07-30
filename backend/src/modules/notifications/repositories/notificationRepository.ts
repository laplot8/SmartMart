import { Notification } from '../../../models/Notification';
import { User } from '../../../models/User';

export const findNotifications = async (
  filter: Record<string, any>,
  skip: number,
  limitNum: number,
): Promise<any[]> => {
  return Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean();
};

export const countNotifications = async (filter: Record<string, any>): Promise<number> => {
  return Notification.countDocuments(filter);
};

export const findAndUpdateNotification = async (
  filter: Record<string, any>,
  update: Record<string, any>,
): Promise<any> => {
  return Notification.findOneAndUpdate(filter, update, { new: true }).exec();
};

export const updateManyNotifications = async (
  filter: Record<string, any>,
  update: Record<string, any>,
): Promise<void> => {
  await Notification.updateMany(filter, update).exec();
};

export const addFcmToken = async (userId: string, token: string): Promise<void> => {
  await User.findByIdAndUpdate(userId, { $addToSet: { fcmTokens: token } }).exec();
};

export const removeFcmToken = async (userId: string, token: string): Promise<void> => {
  await User.findByIdAndUpdate(userId, { $pull: { fcmTokens: token } }).exec();
};
