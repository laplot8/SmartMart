import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middlewares/authenticate';
import { Notification } from '../models/Notification';
import { User } from '../models/User';
import { AppError } from '../middlewares/errorHandler';

export const getNotifications = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const { page = '1', limit = '50' } = req.query;
    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const filter = { targetId: req.user.userId };

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...filter, status: 'unread' }),
    ]);

    res.json({
      success: true,
      data: {
        notifications,
        unreadCount,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const markAsRead = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, targetId: req.user.userId },
      { status: 'read' },
      { new: true },
    );

    if (!notification) throw new AppError('Notification not found', 404);

    res.json({ success: true, data: { notification } });
  } catch (error) {
    next(error);
  }
};

export const markAllAsRead = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    await Notification.updateMany(
      { targetId: req.user.userId, status: 'unread' },
      { status: 'read' },
    );

    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    next(error);
  }
};

export const registerDevice = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const { token } = req.body;
    if (!token) throw new AppError('FCM token is required', 400);

    await User.findByIdAndUpdate(req.user.userId, {
      $addToSet: { fcmTokens: token },
    });

    res.json({ success: true, message: 'Device registered for push notifications' });
  } catch (error) {
    next(error);
  }
};

export const unregisterDevice = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const { token } = req.body;
    await User.findByIdAndUpdate(req.user.userId, {
      $pull: { fcmTokens: token },
    });

    res.json({ success: true, message: 'Device unregistered' });
  } catch (error) {
    next(error);
  }
};
