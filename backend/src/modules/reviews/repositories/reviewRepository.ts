import mongoose, { FilterQuery } from 'mongoose';
import { Review, IReview } from '../../../models/Review';

export const createReview = async (data: Partial<IReview>) => {
  return Review.create(data);
};

export const findOneReview = async (filter: FilterQuery<IReview>) => {
  return Review.findOne(filter).exec();
};

export const findProductReviews = async (
  filter: FilterQuery<IReview>,
  skip: number,
  limitNum: number,
) => {
  return Review.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('userId', 'firstName lastName avatar')
    .lean();
};

export const countReviews = async (filter: FilterQuery<IReview>): Promise<number> => {
  return Review.countDocuments(filter);
};

export const findReviewsByUser = async (
  userId: string,
  skip: number,
  limitNum: number,
) => {
  return Review.find({ userId })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('productId', 'name slug images price status')
    .lean();
};

export const countReviewsByUser = async (userId: string): Promise<number> => {
  return Review.countDocuments({ userId });
};

export const aggregateProductRating = async (productId: string) => {
  const objectId = mongoose.Types.ObjectId.isValid(productId)
    ? new mongoose.Types.ObjectId(productId)
    : productId;
  return Review.aggregate([
    { $match: { productId: objectId } },
    { $group: { _id: null, avgRating: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
};
