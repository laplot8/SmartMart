import mongoose from 'mongoose';
import { Review } from '../../../models/Review';

export const createReview = async (data: any): Promise<any> => {
  return Review.create(data);
};

export const findOneReview = async (filter: Record<string, any>): Promise<any> => {
  return Review.findOne(filter).exec();
};

export const findProductReviews = async (
  filter: Record<string, any>,
  skip: number,
  limitNum: number,
): Promise<any[]> => {
  return Review.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('userId', 'firstName lastName avatar')
    .lean();
};

export const countReviews = async (filter: Record<string, any>): Promise<number> => {
  return Review.countDocuments(filter);
};

export const aggregateProductRating = async (productId: string): Promise<any[]> => {
  const objectId = mongoose.Types.ObjectId.isValid(productId)
    ? new mongoose.Types.ObjectId(productId)
    : productId;
  return Review.aggregate([
    { $match: { productId: objectId, status: 'approved' } },
    { $group: { _id: null, avgRating: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
};
