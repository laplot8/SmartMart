import { AppError } from '../../../errors';
import * as wishlistRepository from '../repositories/wishlistRepository';
import * as productRepository from '../../products/repositories/productRepository';
import { bumpInterest } from '../../../utils/interests';

// Between a view (0.5) and a purchase (3) — wanting to buy something later
// is a stronger signal than glancing at it, but weaker than actually paying.
const WISHLIST_INTEREST_WEIGHT = 2;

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
  bumpInterest(userId, product.category, WISHLIST_INTEREST_WEIGHT).catch((err) =>
    console.error('Failed to bump wishlist interest:', err),
  );
  return getWishlist(userId);
};

export const removeFromWishlist = async (userId: string, productId: string) => {
  await wishlistRepository.removeFromWishlist(userId, productId);
  return getWishlist(userId);
};
