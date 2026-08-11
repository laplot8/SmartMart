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
  // How many times ONE customer may redeem this code — independent of
  // usageLimit, which caps total redemptions across every customer
  // combined. Defaults to 1 (the original, hardcoded "once per person"
  // behavior) so every coupon created before this field existed keeps
  // working exactly as it did.
  perUserLimit: number;
  startDate: Date;
  endDate: Date;
  status: CouponStatus;
  appliesTo: 'all' | 'category' | 'seller';
  targetId?: mongoose.Types.ObjectId;
  // Non-empty only for coupons generated from the customer-churn win-back
  // flow (adminService.sendChurnCouponOffer) — restricts redemption to
  // exactly this set of users instead of everyone. Empty/undefined means
  // the coupon is open to any account, same as before this field existed.
  eligibleUserIds?: mongoose.Types.ObjectId[];
}

type ICouponModel = Model<ICoupon>;

const CouponSchema = new Schema<ICoupon, ICouponModel>(
  {
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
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
    perUserLimit: { type: Number, default: 1, min: 1 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['active', 'expired', 'paused'],
      default: 'active',
    },
    appliesTo: {
      type: String,
      enum: ['all', 'category', 'seller'],
      default: 'all',
    },
    targetId: { type: Schema.Types.ObjectId },
    eligibleUserIds: { type: [Schema.Types.ObjectId], ref: 'User' },
  },
  { timestamps: true },
);

CouponSchema.index({ code: 1 }, { unique: true });
CouponSchema.index({ status: 1, startDate: 1, endDate: 1 });

CouponSchema.index({ code: 1, usedCount: 1 });

export const Coupon =
  (mongoose.models.Coupon as ICouponModel) ||
  mongoose.model<ICoupon, ICouponModel>('Coupon', CouponSchema);
