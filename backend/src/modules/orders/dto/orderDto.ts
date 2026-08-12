export interface ShippingAddressDto {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface CreateOrderDto {
  items: Array<{ productId: string; quantity: number; color?: string }>;
  shippingAddress: ShippingAddressDto;
  paymentMethod: string;
}

export interface RequestRefundDto {
  reason?: string;
}

export interface OrderResponseDto {
  _id: string;
  orderNumber: string;
  userId: string;
  sellerId: string;
  items: Array<{
    productId: string;
    name: string;
    price: number;
    quantity: number;
    total: number;
    image?: string;
    color?: string;
  }>;
  subtotal: number;
  tax: number;
  shipping: number;
  total: number;
  currency: string;
  status: string;
  refundStatus: string;
  shippingAddress: ShippingAddressDto;
  paymentMethod: string;
  paymentStatus: string;
  trackingNumber?: string;
  trackingUrl?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
