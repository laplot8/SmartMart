import { FilterQuery, Types } from 'mongoose';
import { User, IUser } from '../../../models/User';
import { Product, IProduct } from '../../../models/Product';
import { Order, IOrder } from '../../../models/Order';
import { Category, ICategory } from '../../../models/Category';
import { Coupon, ICoupon } from '../../../models/Coupon';
import { Withdrawal, IWithdrawal, WithdrawalStatus } from '../../../models/Withdrawal';
import { Banner, IBanner } from '../../../models/Banner';

export const findUsers = async (filter: FilterQuery<IUser>, skip: number, limitNum: number) => {
  return User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean();
};

export const countUsers = async (filter: FilterQuery<IUser>): Promise<number> => {
  return User.countDocuments(filter);
};

export const findUserById = async (id: string) => {
  return User.findById(id).lean();
};

// `interests` is a Mixed map (category -> weight), so "has interest data" is
// "the object has at least one key" — $expr + $gt against $objectToArray's
// size is the standard Mongo idiom for that, since Mixed fields aren't
// individually indexed keys we can query directly.
export const findUsersWithInterests = async (
  filter: FilterQuery<IUser>,
  skip: number,
  limitNum: number,
) => {
  const query = {
    ...filter,
    $expr: { $gt: [{ $size: { $objectToArray: { $ifNull: ['$interests', {}] } } }, 0] },
  };
  return User.find(query)
    .select('firstName lastName email role interests createdAt')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .lean();
};

export const countUsersWithInterests = async (filter: FilterQuery<IUser>): Promise<number> => {
  const query = {
    ...filter,
    $expr: { $gt: [{ $size: { $objectToArray: { $ifNull: ['$interests', {}] } } }, 0] },
  };
  return User.countDocuments(query);
};

export const updateUserById = async (id: string, data: Partial<IUser>) => {
  return User.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const findUserByIdRaw = async (id: string) => {
  return User.findById(id).exec();
};

// Same atomic-claim pattern as claimRefundTransition/claimWithdrawalTransition
// — guards on the current sub-document status so a double-click (or two
// admins) can't both approve/reject the same pending application. Only the
// status/reviewedAt/rejectionReason fields are set atomically here; the
// caller (approveSellerApplication) still does a follow-up save() for
// role/shopProfile, which is safe because by that point this document
// instance is the sole owner of the (now non-'pending') transition.
export const claimSellerApplicationTransition = async (
  id: string,
  nextStatus: 'approved' | 'rejected',
  rejectionReason?: string,
): Promise<IUser | null> => {
  const setFields: Record<string, unknown> = {
    'sellerApplication.status': nextStatus,
    'sellerApplication.reviewedAt': new Date(),
  };
  if (rejectionReason !== undefined) {
    setFields['sellerApplication.rejectionReason'] = rejectionReason;
  }
  return User.findOneAndUpdate(
    { _id: id, 'sellerApplication.status': 'pending' },
    { $set: setFields },
    { new: true },
  ).exec();
};

export const findProducts = async (
  filter: FilterQuery<IProduct>,
  skip: number,
  limitNum: number,
) => {
  return Product.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('sellerId', 'firstName lastName email')
    .lean();
};

export const countProducts = async (filter: FilterQuery<IProduct>): Promise<number> => {
  return Product.countDocuments(filter);
};

export const updateProductById = async (id: string, data: Partial<IProduct>) => {
  return Product.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const deleteProductById = async (id: string) => {
  return Product.findByIdAndDelete(id).exec();
};

export const findOrders = async (filter: FilterQuery<IOrder>, skip: number, limitNum: number) => {
  return Order.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('userId', 'firstName lastName email')
    .populate('sellerId', 'firstName lastName')
    .lean();
};

export const countOrders = async (filter: FilterQuery<IOrder>): Promise<number> => {
  return Order.countDocuments(filter);
};

export const findOrderByIdRaw = async (id: string) => {
  return Order.findById(id).exec();
};

export const saveOrder = async (order: { save: () => Promise<unknown> }) => {
  return order.save();
};

// Atomically claims a refund decision: the `refundStatus: 'requested'` guard
// lives in the filter, not a separate read-then-check, so two concurrent
// approve/reject calls on the same order can't both succeed — the loser's
// filter simply matches nothing and gets null back. Only the winner (a
// non-null result) should go on to run side effects like reverseSaleForOrder.
export const claimRefundTransition = async (
  id: string,
  nextStatus: 'approved' | 'rejected',
): Promise<IOrder | null> => {
  return Order.findOneAndUpdate(
    { _id: id, refundStatus: 'requested' },
    { $set: { refundStatus: nextStatus } },
    { new: true },
  ).exec();
};

export const findCategories = async (
  filter: FilterQuery<ICategory>,
  skip: number,
  limitNum: number,
) => {
  return Category.find(filter).sort({ sortOrder: 1 }).skip(skip).limit(limitNum).lean();
};

export const countCategories = async (filter: FilterQuery<ICategory>): Promise<number> => {
  return Category.countDocuments(filter);
};

export const createCategory = async (data: Partial<ICategory>) => {
  return Category.create(data);
};

export const findCategoryBySlug = async (slug: string) => {
  return Category.findOne({ slug }).lean();
};

export const findCategoryById = async (id: string) => {
  return Category.findById(id).lean();
};

export const updateCategoryById = async (id: string, data: Partial<ICategory>) => {
  return Category.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const deleteCategoryById = async (id: string) => {
  return Category.findByIdAndDelete(id).exec();
};

export const findCoupons = async (filter: FilterQuery<ICoupon>, skip: number, limitNum: number) => {
  return Coupon.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean();
};

export const countCoupons = async (filter: FilterQuery<ICoupon>): Promise<number> => {
  return Coupon.countDocuments(filter);
};

export const createCoupon = async (data: Partial<ICoupon>) => {
  return Coupon.create(data);
};

export const findCouponByCode = async (code: string) => {
  return Coupon.findOne({ code }).lean();
};

export const findCouponById = async (id: string) => {
  return Coupon.findById(id).lean();
};

export const updateCouponById = async (id: string, data: Partial<ICoupon>) => {
  return Coupon.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const deleteCouponById = async (id: string) => {
  return Coupon.findByIdAndDelete(id).exec();
};

export const findBanners = async () => {
  return Banner.find({}).sort({ createdAt: -1 }).lean();
};

export const createBanner = async (data: Partial<IBanner>) => {
  return Banner.create(data);
};

export const findBannerById = async (id: string) => {
  return Banner.findById(id).exec();
};

export const deleteBannerById = async (id: string) => {
  return Banner.findByIdAndDelete(id).exec();
};

export const countPendingRefunds = async (): Promise<number> => {
  return Order.countDocuments({ refundStatus: 'requested' });
};

export const findWithdrawals = async (
  filter: FilterQuery<IWithdrawal>,
  skip: number,
  limitNum: number,
) => {
  return Withdrawal.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('sellerId', 'firstName lastName email')
    .lean();
};

export const countWithdrawals = async (filter: FilterQuery<IWithdrawal>): Promise<number> => {
  return Withdrawal.countDocuments(filter);
};

export const findWithdrawalByIdRaw = async (id: string) => {
  return Withdrawal.findById(id).exec();
};

export const saveWithdrawal = async (withdrawal: { save: () => Promise<unknown> }) => {
  return withdrawal.save();
};

// Same atomic-claim pattern as claimRefundTransition above — the
// `status: fromStatus` guard is what actually prevents double-approval /
// double-payout under concurrent admin requests, not the caller's earlier
// read.
export const claimWithdrawalTransition = async (
  id: string,
  fromStatus: WithdrawalStatus,
  toStatus: WithdrawalStatus,
): Promise<IWithdrawal | null> => {
  return Withdrawal.findOneAndUpdate(
    { _id: id, status: fromStatus },
    { $set: { status: toStatus, processedAt: new Date() } },
    { new: true },
  ).exec();
};

export const aggregateProductCounts = async (sellerIds: Types.ObjectId[]) => {
  return Product.aggregate([
    { $match: { sellerId: { $in: sellerIds } } },
    { $group: { _id: '$sellerId', count: { $sum: 1 }, revenue: { $sum: '$totalRevenue' } } },
  ]);
};

export const aggregateOrderCounts = async (sellerIds: Types.ObjectId[]) => {
  return Order.aggregate([
    {
      $match: {
        sellerId: { $in: sellerIds },
        status: { $in: ['delivered', 'received'] },
      },
    },
    { $group: { _id: '$sellerId', count: { $sum: 1 }, revenue: { $sum: '$total' } } },
  ]);
};
