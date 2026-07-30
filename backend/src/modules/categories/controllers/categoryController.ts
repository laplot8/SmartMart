import { Request, Response, NextFunction } from 'express';
import * as categoryService from '../services/categoryService';

export const getCategories = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await categoryService.getCategories();
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};
