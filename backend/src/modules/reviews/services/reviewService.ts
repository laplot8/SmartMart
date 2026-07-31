import { Types } from 'mongoose';
import { AppError } from '../../../errors';
import * as reviewRepository from '../repositories/reviewRepository';
import * as productRepository from '../../products/repositories/productRepository';
import { findPurchasedProduct } from '../../orders/repositories/orderRepository';

export const createReview = async (
  userId: string,
  body: { productId: string; rating: number; title?: string; comment: string; images?: string[] },
) => {
  const { productId, rating, title, comment, images } = body;

  if (!productId || !rating || !comment) {
    throw new AppError('Product ID, rating, and comment are required', 400);
  }

  const product = await productRepository.findProductById(productId);
  if (!product) {
    throw new AppError('Product not found', 404);
  }

  const purchased = await findPurchasedProduct(userId, productId);
  if (!purchased) {
    throw new AppError('You can only review products you have purchased', 403);
  }

  const existingReview = await reviewRepository.findOneReview({ userId, productId });
  if (existingReview) {
    throw new AppError('You have already reviewed this product', 409);
  }

  const review = await reviewRepository.createReview({
    productId: new Types.ObjectId(productId),
    userId: new Types.ObjectId(userId),
    sellerId: product.sellerId,
    rating,
    title,
    comment,
    images: images || [],
    status: 'approved',
  });

  const stats = await reviewRepository.aggregateProductRating(productId);
  if (stats.length > 0) {
    await productRepository.updateProductRating(
      productId,
      Math.round(stats[0].avgRating * 10) / 10,
      stats[0].count,
    );
  }

  return { review };
};

export const getProductReviews = async (
  productId: string,
  query: { page?: string; limit?: string },
) => {
  const { page = '1', limit = '10' } = query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  const filter = { productId: productId, status: 'approved' };

  const [reviews, total] = await Promise.all([
    reviewRepository.findProductReviews(filter, skip, limitNum),
    reviewRepository.countReviews(filter),
  ]);

  return {
    reviews,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  };
};
