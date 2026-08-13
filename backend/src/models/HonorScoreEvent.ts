import mongoose, { Schema } from 'mongoose';
import { IBaseDocument } from './baseModel';

export type HonorScoreEventReason =
  | 'order_cancelled'
  | 'report_rejected'
  | 'clean_order_streak'
  | 'admin_adjustment'
  | 'time_recovery';

export interface IHonorScoreEvent extends IBaseDocument {
  userId: mongoose.Types.ObjectId;
  delta: number;
  scoreAfter: number;
  reason: HonorScoreEventReason;
  note?: string;
  relatedId?: mongoose.Types.ObjectId;
}

const HonorScoreEventSchema = new Schema<IHonorScoreEvent>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    delta: { type: Number, required: true },
    scoreAfter: { type: Number, required: true },
    reason: {
      type: String,
      enum: [
        'order_cancelled',
        'report_rejected',
        'clean_order_streak',
        'admin_adjustment',
        'time_recovery',
      ],
      required: true,
    },
    note: { type: String },
    // Loosely typed on purpose — points at whichever document triggered the
    // event (an Order, a Report, ...) depending on `reason`; not a typed ref
    // since it can point at more than one collection.
    relatedId: { type: Schema.Types.ObjectId },
  },
  { timestamps: true },
);

HonorScoreEventSchema.index({ userId: 1, createdAt: -1 });

export const HonorScoreEvent =
  (mongoose.models.HonorScoreEvent as mongoose.Model<IHonorScoreEvent>) ||
  mongoose.model<IHonorScoreEvent>('HonorScoreEvent', HonorScoreEventSchema);
