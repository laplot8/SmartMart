import mongoose, { Schema, Model } from 'mongoose';
import { IBaseDocument } from './baseModel';

export interface ICartItem {
  productId: mongoose.Types.ObjectId;
  quantity: number;
  addedAt: Date;
}

export interface ICart extends IBaseDocument {
  userId: mongoose.Types.ObjectId;
  sellerId?: mongoose.Types.ObjectId;
  items: mongoose.Types.DocumentArray<ICartItem>;
}

interface ICartModel extends Model<ICart> {
  findByUser(userId: mongoose.Types.ObjectId): Promise<ICart | null>;
}

const cartItemSchema = new Schema<ICartItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 1, default: 1 },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const CartSchema = new Schema<ICart, ICartModel>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    sellerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    items: {
      type: [cartItemSchema],
      default: [],
    },
  },
  { timestamps: true },
);

CartSchema.index({ userId: 1 }, { unique: true });
CartSchema.index({ sellerId: 1 });
CartSchema.index({ 'items.productId': 1 });

export const Cart =
  (mongoose.models.Cart as ICartModel) || mongoose.model<ICart, ICartModel>('Cart', CartSchema);
