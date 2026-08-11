import mongoose, { Schema, Model } from 'mongoose';
import { IBaseDocument } from './baseModel';

export interface IPaymentMethod extends IBaseDocument {
  userId: mongoose.Types.ObjectId;
  cardType: string;
  cardHolderName: string;
  lastFourDigits: string;
  expiryMonth: string;
  expiryYear: string;
  isDefault: boolean;
}

const PaymentMethodSchema = new Schema<IPaymentMethod>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    cardType: { type: String, required: true },
    cardHolderName: { type: String, required: true },
    lastFourDigits: { type: String, required: true },
    expiryMonth: { type: String, required: true },
    expiryYear: { type: String, required: true },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true },
);

PaymentMethodSchema.index({ userId: 1 });

export const PaymentMethod =
  (mongoose.models.PaymentMethod as Model<IPaymentMethod>) ||
  mongoose.model<IPaymentMethod>('PaymentMethod', PaymentMethodSchema);
