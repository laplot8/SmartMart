import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middlewares/authenticate';
import { Review } from '../models/Review';
import { Product } from '../models/Product';
import { AppError } from '../middlewares/errorHandler';

export const createReview = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const { productId, rating, title, comment, images } = req.body;

    if (!productId || !rating || !comment) {
      throw new AppError('Product ID, rating, and comment are required', 400);
    }

    const product = await Product.findById(productId);
    if (!product) {
      throw new AppError('Product not found', 404);
    }

    const existingReview = await Review.findOne({
      userId: req.user.userId,
      productId,
    });

    if (existingReview) {
      throw new AppError('You have already reviewed this product', 409);
    }

    const review = await Review.create({
      productId,
      userId: req.user.userId,
      sellerId: product.sellerId,
      rating,
      title,
      comment,
      images: images || [],
      status: 'pending',
    });

    const stats = await Review.aggregate([
      { $match: { productId: review.productId, status: 'approved' } },
      { $group: { _id: null, avgRating: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);

    if (stats.length > 0) {
      await Product.findByIdAndUpdate(productId, {
        rating: Math.round(stats[0].avgRating * 10) / 10,
        reviewCount: stats[0].count,
      });
    }

    res.status(201).json({
      success: true,
      data: { review },
    });
  } catch (error) {
    next(error);
  }
};

export const getProductReviews = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const { page = '1', limit = '10' } = req.query;

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit as string, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [reviews, total] = await Promise.all([
      Review.find({ productId: id, status: 'approved' })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('userId', 'firstName lastName avatar')
        .lean(),
      Review.countDocuments({ productId: id, status: 'approved' }),
    ]);

    res.json({
      success: true,
      data: {
        reviews,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};