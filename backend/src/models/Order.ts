import mongoose, { Schema, Model } from 'mongoose';
import { IBaseDocument } from './baseModel';

export type OrderStatus = 'placed' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
export type RefundStatus = 'none' | 'requested' | 'approved' | 'rejected' | 'processed';

export interface IOrderItem {
  productId: mongoose.Types.ObjectId;
  name: string;
  price: number;
  quantity: number;
  total: number;
  image?: string;
}

export interface IOrder extends IBaseDocument {
  orderNumber: string;
  userId: mongoose.Types.ObjectId;
  sellerId: mongoose.Types.ObjectId;
  items: IOrderItem[];
  subtotal: number;
  tax: number;
  shipping: number;
  total: number;
  currency: string;
  status: OrderStatus;
  refundStatus: RefundStatus;
  shippingAddress: IShippingAddress;
  paymentMethod: string;
  paymentStatus: 'pending' | 'paid' | 'refunded' | 'failed';
  trackingNumber?: string;
  trackingUrl?: string;
  notes?: string;
}

export interface IShippingAddress {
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

const orderItemSchema = new Schema<IOrderItem>({
  productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1 },
  total: { type: Number, required: true, min: 0 },
  image: { type: String },
}, { _id: true });

const shippingAddressSchema = new Schema<IShippingAddress>({
  line1: { type: String, required: true },
  line2: { type: String },
  city: { type: String, required: true },
  state: { type: String, required: true },
  postalCode: { type: String, required: true },
  country: { type: String, required: true },
}, { _id: false });

const OrderSchema = new Schema<IOrder, IOrderModel>(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sellerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: [(items: IOrderItem[]) => items.length > 0, 'Order must have at least one item'],
    },
    subtotal: { type: Number, required: true, min: 0 },
    tax: { type: Number, default: 0, min: 0 },
    shipping: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD' },
    status: {
      type: String,
      enum: ['placed', 'packed', 'shipped', 'delivered', 'cancelled'],
      default: 'placed',
      index: true,
    },
    refundStatus: {
      type: String,
      enum: ['none', 'requested', 'approved', 'rejected', 'processed'],
      default: 'none',
      index: true,
    },
    shippingAddress: { type: shippingAddressSchema, required: true },
    paymentMethod: { type: String, required: true },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'refunded', 'failed'],
      default: 'pending',
      index: true,
    },
    trackingNumber: { type: String },
    trackingUrl: { type: String },
    notes: { type: String },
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
OrderSchema.index({ 'orderNumber': 1 });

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

export const Order = mongoose.models.Order || mongoose.model<IOrder, IOrderModel>('Order', OrderSchema);