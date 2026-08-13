import { FilterQuery } from 'mongoose';
import { Order, IOrder } from '../../../models/Order';

export const createOrder = async (data: Partial<IOrder>) => {
  return Order.create(data);
};

// This screen's status tabs (All/Active/Completed/Cancelled) filter and
// count client-side across the whole fetched set, so it can't switch to
// true server-side paging without a bigger redesign (server-side per-status
// counts). Instead of leaving the query fully unbounded, cap it at a limit
// far beyond what any real customer's order history reaches — a safety net
// against unbounded growth, not a page size.
const MY_ORDERS_SAFETY_LIMIT = 300;

export const findOrdersByUserId = async (userId: string) => {
  return Order.find({ userId }).sort({ createdAt: -1 }).limit(MY_ORDERS_SAFETY_LIMIT).lean();
};

export const findOrderById = async (id: string) => {
  return Order.findById(id).exec();
};

export const findOrderByIdLean = async (id: string) => {
  return Order.findById(id).lean();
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
