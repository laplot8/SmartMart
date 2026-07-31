import { Order } from '../../../models/Order';

export const createOrder = async (data: any): Promise<any> => {
  return Order.create(data);
};

export const findOrdersByUserId = async (userId: string): Promise<any[]> => {
  return Order.find({ userId }).sort({ createdAt: -1 }).lean();
};

export const findOrderById = async (id: string): Promise<any> => {
  return Order.findById(id).exec();
};

export const findOrderByIdLean = async (id: string): Promise<any> => {
  return Order.findById(id).lean();
};

export const findOrders = async (
  filter: Record<string, any>,
  sortOption: Record<string, any>,
  skip: number,
  limitNum: number,
  populate?: string[],
): Promise<any[]> => {
  let query = Order.find(filter).sort(sortOption).skip(skip).limit(limitNum);
  if (populate) {
    for (const p of populate) {
      query = query.populate(p) as any;
    }
  }
  return query.lean() as any;
};

export const countOrders = async (filter: Record<string, any>): Promise<number> => {
  return Order.countDocuments(filter);
};

export const findOrdersBySellerId = async (sellerId: string): Promise<any[]> => {
  return Order.find({ sellerId, status: { $ne: 'cancelled' } })
    .sort({ createdAt: -1 })
    .lean();
};

export const updateOrderById = async (id: string, data: any): Promise<any> => {
  return Order.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const saveOrder = async (order: any): Promise<any> => {
  return order.save();
};

export const findPurchasedProduct = async (userId: string, productId: string): Promise<any> => {
  return Order.findOne({
    userId,
    'items.productId': productId,
    status: { $ne: 'cancelled' },
  }).lean();
};
