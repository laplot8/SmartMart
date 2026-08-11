import { FilterQuery, Types } from 'mongoose';
import { User, IUser } from '../../../models/User';
import { Product, IProduct } from '../../../models/Product';
import { Order, IOrder } from '../../../models/Order';
import { Category, ICategory } from '../../../models/Category';
import { Coupon, ICoupon } from '../../../models/Coupon';
import { Withdrawal, IWithdrawal } from '../../../models/Withdrawal';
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

export const updateUserById = async (id: string, data: Partial<IUser>) => {
  return User.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const findUserByIdRaw = async (id: string) => {
  return User.findById(id).exec();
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

export const sumRevenueAndCount = async (
  from?: Date,
  to?: Date,
): Promise<{ revenue: number; count: number }> => {
  const match: FilterQuery<IOrder> = { status: { $in: ['delivered', 'received'] } };
  if (from || to) {
    match.createdAt = {};
    if (from) (match.createdAt as Record<string, Date>).$gte = from;
    if (to) (match.createdAt as Record<string, Date>).$lt = to;
  }
  const result = await Order.aggregate([
    { $match: match },
    { $group: { _id: null, revenue: { $sum: '$total' }, count: { $sum: 1 } } },
  ]);
  return result[0]
    ? { revenue: result[0].revenue, count: result[0].count }
    : { revenue: 0, count: 0 };
};

export const countPendingRefunds = async (): Promise<number> => {
  return Order.countDocuments({ refundStatus: 'requested' });
};

export const getDailyRevenue = async (days: number) => {
  const from = new Date();
  from.setDate(from.getDate() - (days - 1));
  from.setHours(0, 0, 0, 0);

  return Order.aggregate([
    { $match: { status: { $in: ['delivered', 'received'] }, createdAt: { $gte: from } } },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' },
        },
        revenue: { $sum: '$total' },
        firstDate: { $min: '$createdAt' },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } },
  ]);
};

export const getCategoryRevenue = async () => {
  return Order.aggregate([
    { $match: { status: { $in: ['delivered', 'received'] } } },
    { $unwind: '$items' },
    {
      $lookup: {
        from: 'products',
        localField: 'items.productId',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: { $ifNull: ['$product.category', 'Other'] },
        revenue: { $sum: '$items.total' },
      },
    },
    { $sort: { revenue: -1 } },
  ]);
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
