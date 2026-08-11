import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';
import * as reviewService from '../services/reviewService';

export const createReview = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await reviewService.createReview(req.user.userId, req.body);
    res.status(201).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getProductReviews = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await reviewService.getProductReviews(
      req.params.id,
      req.query as unknown as { page?: string; limit?: string },
    );
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getMyReviews = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await reviewService.getMyReviews(
      req.user.userId,
      req.query as unknown as { page?: string; limit?: string },
    );
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};
