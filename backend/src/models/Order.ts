import mongoose, { Schema, Model } from 'mongoose';
import { IBaseDocument } from './baseModel';

export type OrderStatus = 'placed' | 'packed' | 'shipped' | 'delivered' | 'received' | 'cancelled';
export type RefundStatus = 'none' | 'requested' | 'approved' | 'rejected' | 'processed';
export type RefundCategory =
  | 'damaged'
  | 'wrong_item'
  | 'not_as_described'
  | 'missing_parts'
  | 'quality'
  | 'late_delivery'
  | 'other';
export type CancelCategory =
  'changed_mind' | 'found_better_price' | 'ordered_by_mistake' | 'shipping_too_slow' | 'other';

export interface IOrderItem {
  productId: mongoose.Types.ObjectId;
  name: string;
  price: number;
  quantity: number;
  total: number;
  image?: string;
  // Selected variant color, only present for products with `variants` — see
  // models/Product.ts. Shown on receipts as "{name} ({color})".
  color?: string;
}

export interface IOrder extends IBaseDocument {
  orderNumber: string;
  userId: mongoose.Types.ObjectId;
  sellerId: mongoose.Types.ObjectId;
  items: IOrderItem[];
  subtotal: number;
  tax: number;
  shipping: number;
  discount: number;
  couponCode?: string;
  total: number;
  currency: string;
  status: OrderStatus;
  refundStatus: RefundStatus;
  refundRequestCount?: number;
  refundCategory?: RefundCategory;
  refundReason?: string;
  cancelCategory?: CancelCategory;
  cancelReason?: string;
  shippingAddress: IShippingAddress;
  paymentMethod: string;
  paymentStatus: 'pending' | 'paid' | 'refunded' | 'failed';
  trackingNumber?: string;
  trackingUrl?: string;
  notes?: string;
  // Set the moment status transitions to 'delivered' — the anchor for the
  // per-product refundPeriodDays window (see utils/orderStatus.ts) and for
  // computeAvailableBalance's withdrawal hold period.
  deliveredAt?: Date;
  // Throttles the "please confirm receipt" reminder (see
  // jobs/orderReceiptReminderJob.ts) to at most once per day per order.
  lastReceivedReminderAt?: Date;
}

export interface IShippingAddress {
  fullName?: string;
  phone?: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

interface IOrderModel extends Model<IOrder> {
  findByOrderNumber(orderNumber: string): Promise<IOrder | null>;
  findByUser(userId: mongoose.Types.ObjectId): Promise<IOrder[]>;
  findBySeller(sellerId: mongoose.Types.ObjectId): Promise<IOrder[]>;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    total: { type: Number, required: true, min: 0 },
    image: { type: String },
    color: { type: String },
  },
  { _id: true },
);

const shippingAddressSchema = new Schema<IShippingAddress>(
  {
    fullName: { type: String },
    phone: { type: String },
    line1: { type: String, required: true },
    line2: { type: String },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, required: true },
  },
  { _id: false },
);

const OrderSchema = new Schema<IOrder, IOrderModel>(
  {
    orderNumber: {
      type: String,
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    sellerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: [(items: IOrderItem[]) => items.length > 0, 'Order must have at least one item'],
    },
    subtotal: { type: Number, required: true, min: 0 },
    tax: { type: Number, default: 0, min: 0 },
    shipping: { type: Number, default: 0, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    couponCode: { type: String },
    total: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD' },
    status: {
      type: String,
      enum: ['placed', 'packed', 'shipped', 'delivered', 'received', 'cancelled'],
      default: 'placed',
    },
    refundStatus: {
      type: String,
      enum: ['none', 'requested', 'approved', 'rejected', 'processed'],
      default: 'none',
    },
    refundRequestCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    refundCategory: {
      type: String,
      enum: [
        'damaged',
        'wrong_item',
        'not_as_described',
        'missing_parts',
        'quality',
        'late_delivery',
        'other',
      ],
    },
    refundReason: { type: String },
    cancelCategory: {
      type: String,
      enum: [
        'changed_mind',
        'found_better_price',
        'ordered_by_mistake',
        'shipping_too_slow',
        'other',
      ],
    },
    cancelReason: { type: String },
    shippingAddress: { type: shippingAddressSchema, required: true },
    paymentMethod: { type: String, required: true },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'refunded', 'failed'],
      default: 'pending',
    },
    trackingNumber: { type: String },
    trackingUrl: { type: String },
    notes: { type: String },
    deliveredAt: { type: Date },
    lastReceivedReminderAt: { type: Date },
  },
  { timestamps: true },
);

OrderSchema.index({ orderNumber: 1 }, { unique: true });
OrderSchema.index({ userId: 1, createdAt: -1 });
OrderSchema.index({ sellerId: 1, createdAt: -1 });
OrderSchema.index({ status: 1 });
OrderSchema.index({ refundStatus: 1 });
OrderSchema.index({ paymentStatus: 1 });
OrderSchema.index({ updatedAt: -1 });
OrderSchema.index({ userId: 1, couponCode: 1 });

const generateOrderNumber = (): string => {
  const prefix = 'ORD';
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
};

OrderSchema.pre('validate', function (next) {
  if (this.isNew) {
    this.orderNumber = generateOrderNumber();
  }
  next();
});

export const Order =
  (mongoose.models.Order as IOrderModel) ||
  mongoose.model<IOrder, IOrderModel>('Order', OrderSchema);
