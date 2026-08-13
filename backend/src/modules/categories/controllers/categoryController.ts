import { Request, Response, NextFunction } from 'express';
import { getOptionalUserId } from '../../../utils/auth';
import * as categoryService from '../services/categoryService';

export const getCategories = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getOptionalUserId(req);
    const result = await categoryService.getCategories(userId);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};
