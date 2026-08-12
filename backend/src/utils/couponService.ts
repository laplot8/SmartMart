import { Types } from 'mongoose';
import { AppError } from '../errors';
import { Coupon, ICoupon } from '../models/Coupon';
import { CouponRedemption } from '../models/CouponRedemption';
import { Order } from '../models/Order';

// Excludes 0/O/1/I so a human reading a screenshot or a notification never
// has to guess which character they're looking at.
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const randomCodeSuffix = (length: number): string => {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
};

export const generateUniqueCouponCode = async (prefix: string): Promise<string> => {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = `${prefix}${randomCodeSuffix(5)}`;
    // eslint-disable-next-line no-await-in-loop
    const exists = await Coupon.exists({ code });
    if (!exists) return code;
  }
  throw new AppError('Failed to generate a unique coupon code — please try again', 500);
};

export const computeDiscount = (
  coupon: Pick<ICoupon, 'discountType' | 'discountValue' | 'maxDiscount'>,
  subtotal: number,
): number => {
  let discount =
    coupon.discountType === 'percentage'
      ? (subtotal * coupon.discountValue) / 100
      : coupon.discountValue;
  if (coupon.maxDiscount != null) discount = Math.min(discount, coupon.maxDiscount);
  // A coupon can never make an order free-and-then-some.
  discount = Math.min(discount, subtotal);
  return Math.round(discount * 100) / 100;
};

/**
 * The single source of truth for "can this user redeem this code right
 * now, against this subtotal" — used both by the checkout-preview endpoint
 * (client-supplied subtotal, for UX only) and by order creation itself
 * (server-derived subtotal, authoritative). Throws a specific, user-facing
 * AppError for every failure case rather than a generic "invalid coupon".
 */
export const validateCoupon = async (
  code: string,
  userId: string,
  subtotal: number,
): Promise<ICoupon> => {
  const normalized = code.trim().toUpperCase();
  if (!normalized) throw new AppError('Enter a coupon code', 400);

  const coupon = await Coupon.findOne({ code: normalized });
  if (!coupon) throw new AppError('Invalid coupon code', 400);

  const now = new Date();
  if (coupon.status === 'paused') throw new AppError('This coupon is currently paused', 400);
  if (coupon.status === 'expired' || now > coupon.endDate) {
    throw new AppError('This coupon has expired', 400);
  }
  if (now < coupon.startDate) throw new AppError('This coupon is not active yet', 400);
  if (coupon.usedCount >= coupon.usageLimit) {
    throw new AppError('This coupon has reached its usage limit', 400);
  }
  if (subtotal < coupon.minPurchase) {
    throw new AppError(
      `This coupon requires a minimum purchase of $${coupon.minPurchase.toFixed(2)}`,
      400,
    );
  }
  if (coupon.eligibleUserIds && coupon.eligibleUserIds.length > 0) {
    const eligible = coupon.eligibleUserIds.some((id) => id.toString() === userId);
    if (!eligible) throw new AppError('This coupon is not available for your account', 400);
  }

  // perUserLimit defaults to 1 at the schema level, but a `.lean()` read of
  // a coupon created before this field existed can still come back without
  // it, so fall back explicitly rather than trust `>= undefined` (always
  // false, silently unlimited).
  //
  // This count is a fast, friendly pre-check only (same role as the
  // effectiveStock check in orderService.createOrder) — several concurrent
  // checkouts can all read the same pre-redemption count and all pass here.
  // claimCouponUserSlot below is what's actually race-safe; this just gives
  // a clear "already used" error before any order/stock work happens in the
  // overwhelmingly common (non-concurrent) case.
  const perUserLimit = coupon.perUserLimit ?? 1;
  const timesUsedByUser = await Order.countDocuments({
    userId: new Types.ObjectId(userId),
    couponCode: coupon.code,
  });
  if (timesUsedByUser >= perUserLimit) {
    throw new AppError(
      perUserLimit === 1
        ? 'You have already used this coupon'
        : `You've already used this coupon the maximum ${perUserLimit} times`,
      400,
    );
  }

  return coupon;
};

// Atomically claims one of this user's perUserLimit redemption slots for
// this coupon. Returns true if claimed, false if the user has already used
// up their per-user allowance — race-safe via the unique {couponId, userId}
// index on CouponRedemption: a conditional update (count < perUserLimit)
// handles claim #2..N normally, while the *first* claim past the limit
// tries to upsert a document that already exists (just with count already
// at the cap) and collides with the unique index instead, which is what
// actually closes the race two concurrent checkouts could otherwise both
// slip through.
export const claimCouponUserSlot = async (
  couponId: Types.ObjectId,
  userId: string,
  perUserLimit: number,
): Promise<boolean> => {
  try {
    await CouponRedemption.findOneAndUpdate(
      { couponId, userId: new Types.ObjectId(userId), count: { $lt: perUserLimit } },
      { $inc: { count: 1 } },
      { upsert: true },
    );
    return true;
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return false;
    throw err;
  }
};

// Compensating action for claimCouponUserSlot — used when a claim succeeded
// but a later step in the same checkout (global usageLimit redemption,
// order creation) failed, so the slot doesn't stay permanently consumed for
// an order that was never actually placed.
export const releaseCouponUserSlot = async (
  couponId: Types.ObjectId,
  userId: string,
): Promise<void> => {
  await CouponRedemption.updateOne(
    { couponId, userId: new Types.ObjectId(userId), count: { $gt: 0 } },
    { $inc: { count: -1 } },
  );
};

// Atomic increment guarded by the same condition validateCoupon already
// checked, so two concurrent checkouts racing for the very last redemption
// can't both succeed — the loser gets a clear error instead of silently
// pushing usedCount past usageLimit.
export const redeemCoupon = async (couponId: Types.ObjectId): Promise<void> => {
  const result = await Coupon.updateOne(
    { _id: couponId, $expr: { $lt: ['$usedCount', '$usageLimit'] } },
    { $inc: { usedCount: 1 } },
  );
  if (result.modifiedCount === 0) {
    throw new AppError('This coupon just reached its usage limit', 400);
  }
};
