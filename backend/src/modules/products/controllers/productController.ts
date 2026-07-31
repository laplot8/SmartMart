import { Request, Response, NextFunction } from 'express';
import * as productService from '../services/productService';
import type { ProductQueryDto } from '../dto/productDto';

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

export const getProductById = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const product = await productService.getProductById(req.params.id);
    res.json({ success: true, data: { product } });
  } catch (error) {
    next(error);
  }
};
