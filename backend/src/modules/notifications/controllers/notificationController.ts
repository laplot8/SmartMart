import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';
import * as notificationService from '../services/notificationService';

export const getNotifications = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await notificationService.getNotifications(req.user.userId, req.query);
    res.json({ success: true, data: result });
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
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await notificationService.markAsRead(
      req.user.userId,
      req.params.id,
      req.query.target as string | undefined,
    );
    res.json({ success: true, data: result });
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
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    await notificationService.markAllAsRead(
      req.user.userId,
      req.query.target as string | undefined,
    );
    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    next(error);
  }
};

export const deleteNotification = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    await notificationService.deleteNotification(
      req.user.userId,
      req.params.id,
      req.query.target as string | undefined,
    );
    res.json({ success: true, message: 'Notification deleted' });
  } catch (error) {
    next(error);
  }
};

export const deleteAllNotifications = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    await notificationService.deleteAllNotifications(
      req.user.userId,
      req.query.target as string | undefined,
    );
    res.json({ success: true, message: 'All notifications deleted' });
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
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    await notificationService.registerDevice(req.user.userId, req.body.token);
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
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    await notificationService.unregisterDevice(req.user.userId, req.body.token);
    res.json({ success: true, message: 'Device unregistered' });
  } catch (error) {
    next(error);
  }
};
