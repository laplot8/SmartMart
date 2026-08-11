import { IOrder } from '../models/Order';
import {
  restoreStockForOrder as restoreStock,
  reverseSaleForOrder as reverseSale,
  incrementProductStats,
} from '../modules/products/repositories/productRepository';

export const VALID_STATUS_TRANSITIONS: Record<string, string[]> = {
  placed: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: ['received'],
  received: [],
  cancelled: [],
};

export const validateTransition = (current: string, next: string): boolean => {
  const allowed = VALID_STATUS_TRANSITIONS[current];
  if (!allowed) return false;
  return allowed.includes(next);
};

export const restoreStockForOrder = async (order: IOrder): Promise<void> => {
  await restoreStock(order.items);
};

export const reverseSaleForOrder = async (order: IOrder): Promise<void> => {
  await reverseSale(order.items);
};

// Revenue/units-sold are only counted once an order is actually delivered
// (not merely placed) — a placed order can still be cancelled, so counting
// it immediately overstates a seller's real, realized revenue.
export const recordDeliveredSale = async (order: IOrder): Promise<void> => {
  for (const item of order.items) {
    await incrementProductStats(item.productId.toString(), 0, item.quantity, item.total);
  }
};
