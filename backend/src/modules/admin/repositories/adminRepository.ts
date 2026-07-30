import { User } from '../../../models/User';
import { Product } from '../../../models/Product';
import { Order } from '../../../models/Order';
import { Category } from '../../../models/Category';
import { Coupon } from '../../../models/Coupon';

export const findUsers = async (
  filter: Record<string, any>,
  skip: number,
  limitNum: number,
): Promise<any[]> => {
  return User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean();
};

export const countUsers = async (filter: Record<string, any>): Promise<number> => {
  return User.countDocuments(filter);
};

export const findUserById = async (id: string): Promise<any> => {
  return User.findById(id).lean();
};

export const updateUserById = async (
  id: string,
  data: Record<string, any>,
): Promise<any> => {
  return User.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const deleteUserById = async (id: string): Promise<any> => {
  return User.findByIdAndDelete(id).exec();
};

export const findUserByIdRaw = async (id: string): Promise<any> => {
  return User.findById(id).exec();
};

export const deleteUserDoc = async (user: any): Promise<void> => {
  await user.deleteOne();
};

export const findProducts = async (
  filter: Record<string, any>,
  skip: number,
  limitNum: number,
): Promise<any[]> => {
  return Product.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('sellerId', 'firstName lastName email')
    .lean();
};

export const countProducts = async (filter: Record<string, any>): Promise<number> => {
  return Product.countDocuments(filter);
};

export const updateProductById = async (
  id: string,
  data: Record<string, any>,
): Promise<any> => {
  return Product.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const deleteProductById = async (id: string): Promise<any> => {
  return Product.findByIdAndDelete(id).exec();
};

export const findOrders = async (
  filter: Record<string, any>,
  skip: number,
  limitNum: number,
): Promise<any[]> => {
  return Order.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('userId', 'firstName lastName email')
    .populate('sellerId', 'firstName lastName')
    .lean();
};

export const countOrders = async (filter: Record<string, any>): Promise<number> => {
  return Order.countDocuments(filter);
};

export const updateOrderById = async (
  id: string,
  data: Record<string, any>,
): Promise<any> => {
  return Order.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const findOrderByIdRaw = async (id: string): Promise<any> => {
  return Order.findById(id).exec();
};

export const saveOrder = async (order: any): Promise<any> => {
  return order.save();
};

export const findCategories = async (
  filter: Record<string, any>,
  skip: number,
  limitNum: number,
): Promise<any[]> => {
  return Category.find(filter).sort({ sortOrder: 1 }).skip(skip).limit(limitNum).lean();
};

export const countCategories = async (filter: Record<string, any>): Promise<number> => {
  return Category.countDocuments(filter);
};

export const createCategory = async (data: any): Promise<any> => {
  return Category.create(data);
};

export const findCategoryBySlug = async (slug: string): Promise<any> => {
  return Category.findOne({ slug }).lean();
};

export const updateCategoryById = async (
  id: string,
  data: Record<string, any>,
): Promise<any> => {
  return Category.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const deleteCategoryById = async (id: string): Promise<any> => {
  return Category.findByIdAndDelete(id).exec();
};

export const findCoupons = async (
  filter: Record<string, any>,
  skip: number,
  limitNum: number,
): Promise<any[]> => {
  return Coupon.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean();
};

export const countCoupons = async (filter: Record<string, any>): Promise<number> => {
  return Coupon.countDocuments(filter);
};

export const createCoupon = async (data: any): Promise<any> => {
  return Coupon.create(data);
};

export const findCouponByCode = async (code: string): Promise<any> => {
  return Coupon.findOne({ code }).lean();
};

export const updateCouponById = async (
  id: string,
  data: Record<string, any>,
): Promise<any> => {
  return Coupon.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const deleteCouponById = async (id: string): Promise<any> => {
  return Coupon.findByIdAndDelete(id).exec();
};

export const aggregateProductCounts = async (
  sellerIds: any[],
): Promise<any[]> => {
  return Product.aggregate([
    { $match: { sellerId: { $in: sellerIds } } },
    { $group: { _id: '$sellerId', count: { $sum: 1 }, revenue: { $sum: '$totalRevenue' } } },
  ]);
};

export const aggregateOrderCounts = async (
  sellerIds: any[],
): Promise<any[]> => {
  return Order.aggregate([
    { $match: { sellerId: { $in: sellerIds } } },
    { $group: { _id: '$sellerId', count: { $sum: 1 }, revenue: { $sum: '$total' } } },
  ]);
};
