import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';
import * as wishlistService from '../services/wishlistService';

export const getWishlist = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await wishlistService.getWishlist(req.user.userId);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const addToWishlist = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await wishlistService.addToWishlist(req.user.userId, req.body.productId);
    res.status(201).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const removeFromWishlist = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await wishlistService.removeFromWishlist(req.user.userId, req.params.productId);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};
