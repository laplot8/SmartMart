import mongoose, { Schema, Model } from 'mongoose';
import { IBaseDocument } from './baseModel';

export interface IReview extends IBaseDocument {
  productId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  sellerId: mongoose.Types.ObjectId;
  orderId?: mongoose.Types.ObjectId;
  rating: number;
  title?: string;
  comment: string;
  images: string[];
  status: 'pending' | 'approved' | 'rejected';
  helpfulCount: number;
}

interface IReviewModel extends Model<IReview> {
  findByProduct(productId: mongoose.Types.ObjectId): Promise<IReview[]>;
  findByUser(userId: mongoose.Types.ObjectId): Promise<IReview[]>;
}

const ReviewSchema = new Schema<IReview, IReviewModel>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sellerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    comment: {
      type: String,
      required: true,
      trim: true,
    },
    images: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    helpfulCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

ReviewSchema.index({ productId: 1, createdAt: -1 });
ReviewSchema.index({ userId: 1, productId: 1 }, { unique: true });
ReviewSchema.index({ sellerId: 1 });
ReviewSchema.index({ status: 1 });
ReviewSchema.index({ orderId: 1 });

export const Review = mongoose.models.Review || mongoose.model<IReview, IReviewModel>('Review', ReviewSchema);