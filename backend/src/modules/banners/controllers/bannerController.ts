import { Request, Response, NextFunction } from 'express';
import * as bannerService from '../services/bannerService';

export const getBanners = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await bannerService.getBanners();
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};
