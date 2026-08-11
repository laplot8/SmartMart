import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';
import * as paymentMethodService from '../services/paymentMethodService';

export const getPaymentMethods = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const paymentMethods = await paymentMethodService.getPaymentMethods(req.user.userId);
    res.json({ success: true, data: { paymentMethods } });
  } catch (error) {
    next(error);
  }
};

export const addPaymentMethod = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const paymentMethods = await paymentMethodService.addPaymentMethod(req.user.userId, req.body);
    res.status(201).json({ success: true, data: { paymentMethods } });
  } catch (error) {
    next(error);
  }
};

export const updatePaymentMethod = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const paymentMethods = await paymentMethodService.updatePaymentMethod(
      req.user.userId,
      req.params.id,
      req.body,
    );
    res.json({ success: true, data: { paymentMethods } });
  } catch (error) {
    next(error);
  }
};

export const deletePaymentMethod = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const paymentMethods = await paymentMethodService.deletePaymentMethod(
      req.user.userId,
      req.params.id,
    );
    res.json({ success: true, data: { paymentMethods } });
  } catch (error) {
    next(error);
  }
};

export const setDefaultPaymentMethod = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const paymentMethods = await paymentMethodService.setDefaultPaymentMethod(
      req.user.userId,
      req.params.id,
    );
    res.json({ success: true, data: { paymentMethods } });
  } catch (error) {
    next(error);
  }
};
