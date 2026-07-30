import { Request, Response, NextFunction } from 'express';
import { Category } from '../models/Category';

export const getCategories = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const categories = await Category.find({ isActive: true })
      .sort({ sortOrder: 1 })
      .lean();

    res.json({
      success: true,
      data: { categories },
    });
  } catch (error) {
    next(error);
  }
};