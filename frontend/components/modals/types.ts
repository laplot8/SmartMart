export interface AppNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: 'order' | 'promo' | 'system';
}

export interface FilterState {
  categories: string[];
  minPrice: number;
  maxPrice: number;
  minRating: number;
  sortBy: 'popular' | 'price_low' | 'price_high' | 'newest' | 'rating';
}

export const DEFAULT_FILTER_STATE: FilterState = {
  categories: [],
  minPrice: 0,
  maxPrice: 500,
  minRating: 0,
  sortBy: 'popular',
};

export type OrderStatus = 'processing' | 'shipped' | 'delivered' | 'cancelled';

export interface Order {
  id: string;
  orderNumber: string;
  date: string;
  status: OrderStatus;
  itemCount: number;
  total: number;
  thumbnail?: string;
}

export type AddressLabel = 'Home' | 'Work' | 'Other';

export interface Address {
  id: string;
  label: AddressLabel;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zip: string;
  isDefault: boolean;
}

export type CardBrand = 'visa' | 'mastercard' | 'amex' | 'unknown';

export interface PaymentMethod {
  id: string;
  cardholderName: string;
  last4: string;
  brand: CardBrand;
  expiryMonth: string;
  expiryYear: string;
  isDefault: boolean;
}

export interface Language {
  code: string;
  label: string;
  nativeLabel: string;
}
