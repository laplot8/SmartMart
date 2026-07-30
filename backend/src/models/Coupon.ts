import mongoose, { Schema, Model } from 'mongoose';
import { IBaseDocument } from './baseModel';

export type CouponDiscountType = 'percentage' | 'fixed';
export type CouponStatus = 'active' | 'expired' | 'paused';

export interface ICoupon extends IBaseDocument {
  code: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minPurchase: number;
  maxDiscount?: number;
  usageLimit: number;
  usedCount: number;
  startDate: Date;
  endDate: Date;
  status: CouponStatus;
  appliesTo: 'all' | 'category' | 'seller';
  targetId?: mongoose.Types.ObjectId;
}

interface ICouponModel extends Model<ICoupon> {
  findValidCoupon(code: string): Promise<ICoupon | null>;
}

const CouponSchema = new Schema<ICoupon, ICouponModel>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    discountType: {
      type: String,
      enum: ['percentage', 'fixed'],
      required: true,
    },
    discountValue: {
      type: Number,
      required: true,
      min: 0,
    },
    minPurchase: { type: Number, default: 0, min: 0 },
    maxDiscount: { type: Number, min: 0 },
    usageLimit: { type: Number, required: true, min: 1 },
    usedCount: { type: Number, default: 0, min: 0 },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, required: true, index: true },
    status: {
      type: String,
      enum: ['active', 'expired', 'paused'],
      default: 'active',
      index: true,
    },
    appliesTo: {
      type: String,
      enum: ['all', 'category', 'seller'],
      default: 'all',
    },
    targetId: { type: Schema.Types.ObjectId, index: true },
  },
  { timestamps: true },
);

CouponSchema.index({ code: 1 }, { unique: true });
CouponSchema.index({ status: 1, startDate: 1, endDate: 1 });


CouponSchema.index({ code: 1, usedCount: 1 });

export const Coupon = mongoose.models.Coupon || mongoose.model<ICoupon, ICouponModel>('Coupon', CouponSchema);