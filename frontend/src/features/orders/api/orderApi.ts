import { api } from '../../../services/api/httpClient';

export type RefundCategory =
  | 'damaged'
  | 'wrong_item'
  | 'not_as_described'
  | 'missing_parts'
  | 'quality'
  | 'late_delivery'
  | 'other';

export type CancelCategory =
  | 'changed_mind'
  | 'found_better_price'
  | 'ordered_by_mistake'
  | 'shipping_too_slow'
  | 'other';

export interface ApiOrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  total: number;
  image?: string;
  color?: string;
}

export interface ApiOrder {
  _id: string;
  orderNumber: string;
  userId: string;
  items: ApiOrderItem[];
  subtotal: number;
  tax: number;
  shipping: number;
  discount?: number;
  couponCode?: string;
  total: number;
  currency: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  shippingAddress: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface MappedOrderItem {
  name: string;
  quantity: number;
  subtotal: number;
  color?: string;
}

export interface MappedOrder {
  id: string;
  orderNumber: string;
  products: MappedOrderItem[];
  totalQuantity: number;
  totalBill: number;
  status: string;
  date: string;
  time: string;
  raw: ApiOrder;
}

const formatDate = (iso: string): string => {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric',
  });
};

const formatTime = (iso: string): string => {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric', minute: '2-digit', hour12: true,
  });
};

export const mapOrder = (o: ApiOrder): MappedOrder => {
  const totalQuantity = o.items.reduce((s, i) => s + i.quantity, 0);
  return {
    id: o._id,
    orderNumber: o.orderNumber,
    products: o.items.map(i => ({
      name: i.name,
      quantity: i.quantity,
      subtotal: i.total,
      color: i.color,
    })),
    totalQuantity,
    totalBill: o.total,
    status: o.status,
    date: formatDate(o.createdAt),
    time: formatTime(o.createdAt),
    raw: o,
  };
};

const STATUS_MAP: Record<string, string> = {
  placed: 'Order Placed',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  received: 'Received',
  cancelled: 'Cancelled',
};

export const displayStatus = (status: string): string => STATUS_MAP[status] || status;

export interface CouponPreview {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  discount: number;
  total: number;
}

export const orderApi = {
  create: async (data: {
    items: Array<{ productId: string; quantity: number; color?: string }>;
    shippingAddress: {
      line1: string;
      city: string;
      state: string;
      postalCode: string;
      country: string;
    };
    paymentMethod: string;
    couponCode?: string;
  }): Promise<{ success: boolean; data: { order: ApiOrder } }> => {
    const response = await api.post('/orders', data);
    return response.data;
  },

  validateCoupon: async (
    code: string,
    subtotal: number,
  ): Promise<{ success: boolean; data: CouponPreview }> => {
    const response = await api.post('/orders/validate-coupon', { code, subtotal });
    return response.data;
  },

  list: async (): Promise<{ success: boolean; data: { orders: ApiOrder[] } }> => {
    const response = await api.get('/orders');
    return response.data;
  },

  getById: async (id: string): Promise<{ success: boolean; data: { order: ApiOrder } }> => {
    const response = await api.get(`/orders/${id}`);
    return response.data;
  },

  requestRefund: async (
    id: string,
    category: RefundCategory,
    reason: string,
  ): Promise<{ success: boolean; data: { order: ApiOrder } }> => {
    const response = await api.post(`/orders/${id}/refund-request`, { category, reason });
    return response.data;
  },

  cancel: async (
    id: string,
    category: CancelCategory,
    reason: string,
  ): Promise<{ success: boolean; data: { order: ApiOrder } }> => {
    const response = await api.patch(`/orders/${id}/cancel`, { category, reason });
    return response.data;
  },

  markReceived: async (id: string): Promise<{ success: boolean; data: { order: ApiOrder } }> => {
    const response = await api.patch(`/orders/${id}/receive`);
    return response.data;
  },

  getOrderTracking: async (id: string): Promise<{
    success: boolean;
    data: {
      currentStatus: string;
      refundStatus: string;
      refundRequestCount: number;
      trackingNumber: string | null;
      trackingUrl: string | null;
      cancelled: boolean;
      steps: Array<{ key: string; label: string; date?: string; time?: string }>;
      orderDate: string;
      orderTime: string;
    };
  }> => {
    const response = await api.get(`/orders/${id}/tracking`);
    return response.data;
  },
};