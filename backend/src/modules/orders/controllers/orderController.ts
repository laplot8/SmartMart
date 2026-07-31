import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';
import * as orderService from '../services/orderService';

export const createOrder = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await orderService.createOrder(req.user.userId, req.body);
    res.status(201).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getOrders = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await orderService.getOrders(req.user.userId);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getOrderById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await orderService.getOrderById(req.user.userId, req.params.id);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const requestRefund = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await orderService.requestRefund(
      req.user.userId,
      req.params.id,
      req.body.reason,
    );
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getOrderTracking = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await orderService.getOrderTracking(req.user.userId, req.params.id);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};
