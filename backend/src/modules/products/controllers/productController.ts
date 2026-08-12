import { Request, Response, NextFunction } from 'express';
import { JwtPayload } from 'jsonwebtoken';
import { verifyAccessToken } from '../../../utils/auth';
import * as productService from '../services/productService';
import type { ProductQueryDto } from '../dto/productDto';

const getOptionalUserId = (req: Request): string | null => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    const decoded = verifyAccessToken(authHeader.split(' ')[1]);
    return (decoded as JwtPayload).userId || null;
  } catch {
    return null;
  }
};

export const getProducts = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await productService.getProducts(req.query as unknown as ProductQueryDto);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getFeaturedProducts = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getOptionalUserId(req);
    const limit = parseInt(req.query.limit as string, 10) || 10;
    const result = await productService.getFeaturedProducts(userId, limit);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const trackSearch = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getOptionalUserId(req);
    await productService.trackSearch(userId, req.body?.query);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
};

export const getPopularSearches = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await productService.getPopularSearches();
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getSuggestedProducts = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getOptionalUserId(req);
    const categories =
      typeof req.query.categories === 'string'
        ? req.query.categories
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean)
        : [];
    const excludeIds =
      typeof req.query.excludeIds === 'string'
        ? req.query.excludeIds
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean)
        : [];
    const limit = parseInt(req.query.limit as string, 10) || 8;
    const result = await productService.getSuggestedProducts(userId, categories, excludeIds, limit);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getProductById = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getOptionalUserId(req);
    const product = await productService.getProductById(req.params.id, userId);
    res.json({ success: true, data: { product } });
  } catch (error) {
    next(error);
  }
};
