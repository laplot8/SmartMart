import { FilterQuery } from 'mongoose';
import { Order, IOrder } from '../../../models/Order';

export const createOrder = async (data: Partial<IOrder>) => {
  return Order.create(data);
};

export const findOrdersByUserId = async (userId: string) => {
  return Order.find({ userId }).sort({ createdAt: -1 }).lean();
};

export const findOrderById = async (id: string) => {
  return Order.findById(id).exec();
};

export const findOrderByIdLean = async (id: string) => {
  return Order.findById(id).lean();
};

export const findOrders = async (
  filter: FilterQuery<IOrder>,
  sortOption: Record<string, 1 | -1>,
  skip: number,
  limitNum: number,
  populate?: string[],
) => {
  let query = Order.find(filter).sort(sortOption).skip(skip).limit(limitNum);
  if (populate) {
    for (const p of populate) {
      query = query.populate(p);
    }
  }
  return query.lean();
};

export const countOrders = async (filter: FilterQuery<IOrder>): Promise<number> => {
  return Order.countDocuments(filter);
};

export const findOrdersBySellerId = async (sellerId: string) => {
  return Order.find({ sellerId, status: { $ne: 'cancelled' } })
    .sort({ createdAt: -1 })
    .lean();
};

export const updateOrderById = async (id: string, data: Partial<IOrder>) => {
  return Order.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const saveOrder = async (order: { save: () => Promise<unknown> }) => {
  return order.save();
};

export const findPurchasedProduct = async (userId: string, productId: string) => {
  return Order.findOne({
    userId,
    'items.productId': productId,
    status: { $ne: 'cancelled' },
  }).lean();
};
