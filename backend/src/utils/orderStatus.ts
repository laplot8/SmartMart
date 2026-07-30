import { Product } from '../models/Product';
import { IOrder } from '../models/Order';

export const VALID_STATUS_TRANSITIONS: Record<string, string[]> = {
  placed: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

export const validateTransition = (current: string, next: string): boolean => {
  const allowed = VALID_STATUS_TRANSITIONS[current];
  if (!allowed) return false;
  return allowed.includes(next);
};

export const restoreStockForOrder = async (order: IOrder): Promise<void> => {
  for (const item of order.items) {
    await Product.findByIdAndUpdate(item.productId, {
      $inc: { stock: item.quantity, totalSold: -item.quantity, totalRevenue: -item.total },
    });
  }
};
