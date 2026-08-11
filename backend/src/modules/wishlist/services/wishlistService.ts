import { AppError } from '../../../errors';
import * as wishlistRepository from '../repositories/wishlistRepository';
import * as productRepository from '../../products/repositories/productRepository';

export const getWishlist = async (userId: string) => {
  const products = await wishlistRepository.findWishlist(userId);
  return { products };
};

export const addToWishlist = async (userId: string, productId: string) => {
  if (!productId) {
    throw new AppError('Product ID is required', 400);
  }
  const product = await productRepository.findProductById(productId);
  if (!product) {
    throw new AppError('Product not found', 404);
  }
  await wishlistRepository.addToWishlist(userId, productId);
  return getWishlist(userId);
};

export const removeFromWishlist = async (userId: string, productId: string) => {
  await wishlistRepository.removeFromWishlist(userId, productId);
  return getWishlist(userId);
};
