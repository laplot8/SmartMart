import { IOrder } from '../models/Order';
import { restoreStockForOrder as restoreStock } from '../modules/products/repositories/productRepository';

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
