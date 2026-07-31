import { FilterQuery, Types } from 'mongoose';
import { User, IUser } from '../../../models/User';
import { Product, IProduct } from '../../../models/Product';
import { Order, IOrder } from '../../../models/Order';
import { Category, ICategory } from '../../../models/Category';
import { Coupon, ICoupon } from '../../../models/Coupon';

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

export const deleteUserById = async (id: string) => {
  return User.findByIdAndDelete(id).exec();
};

export const findUserByIdRaw = async (id: string) => {
  return User.findById(id).exec();
};

export const deleteUserDoc = async (user: { deleteOne: () => Promise<unknown> }): Promise<void> => {
  await user.deleteOne();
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

export const updateOrderById = async (id: string, data: Partial<IOrder>) => {
  return Order.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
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

export const aggregateProductCounts = async (sellerIds: Types.ObjectId[]) => {
  return Product.aggregate([
    { $match: { sellerId: { $in: sellerIds } } },
    { $group: { _id: '$sellerId', count: { $sum: 1 }, revenue: { $sum: '$totalRevenue' } } },
  ]);
};

export const aggregateOrderCounts = async (sellerIds: Types.ObjectId[]) => {
  return Order.aggregate([
    { $match: { sellerId: { $in: sellerIds } } },
    { $group: { _id: '$sellerId', count: { $sum: 1 }, revenue: { $sum: '$total' } } },
  ]);
};
