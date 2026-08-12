import mongoose, { Schema, Model } from 'mongoose';
import { IBaseDocument } from './baseModel';

export type WithdrawalStatus = 'pending' | 'approved' | 'rejected' | 'paid';

export interface IWithdrawal extends IBaseDocument {
  sellerId: mongoose.Types.ObjectId;
  amount: number;
  status: WithdrawalStatus;
  method?: string;
  note?: string;
  processedAt?: Date;
}

const WithdrawalSchema = new Schema<IWithdrawal>(
  {
    sellerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'paid'],
      default: 'pending',
    },
    method: { type: String },
    note: { type: String },
    processedAt: { type: Date },
  },
  { timestamps: true },
);

WithdrawalSchema.index({ sellerId: 1, status: 1, createdAt: -1 });
// DB-enforced (not just app-checked) — guarantees a seller can never have
// two 'pending' withdrawals at once, even under concurrent requests. This is
// what actually closes the balance race in createWithdrawal (see
// sellerService.ts): computeAvailableBalance is a read-then-check, but two
// concurrent submissions can no longer both win, because the second insert
// is rejected by MongoDB itself before either app process gets a chance to
// race past the balance check.
WithdrawalSchema.index(
  { sellerId: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } },
);

export const Withdrawal =
  (mongoose.models.Withdrawal as Model<IWithdrawal>) ||
  mongoose.model<IWithdrawal>('Withdrawal', WithdrawalSchema);
