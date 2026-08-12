import mongoose, { Schema, Model } from 'mongoose';
import { IBaseDocument } from './baseModel';

// Tracks how many times a specific user has redeemed a specific coupon —
// exists purely to make couponService.claimCouponUserSlot atomic (see that
// file). Deriving "times used" by counting Order documents (the older
// approach, still used for the fast pre-check in validateCoupon) is a
// read-then-act race: several concurrent checkouts can each read the same
// pre-redemption count and all pass, letting one customer redeem a
// single-use coupon several times over. This collection's unique index on
// {couponId, userId} is what actually closes that race.
export interface ICouponRedemption extends IBaseDocument {
  couponId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  count: number;
}

type ICouponRedemptionModel = Model<ICouponRedemption>;

const CouponRedemptionSchema = new Schema<ICouponRedemption, ICouponRedemptionModel>(
  {
    couponId: { type: Schema.Types.ObjectId, ref: 'Coupon', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    count: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

CouponRedemptionSchema.index({ couponId: 1, userId: 1 }, { unique: true });

export const CouponRedemption =
  (mongoose.models.CouponRedemption as ICouponRedemptionModel) ||
  mongoose.model<ICouponRedemption, ICouponRedemptionModel>(
    'CouponRedemption',
    CouponRedemptionSchema,
  );
