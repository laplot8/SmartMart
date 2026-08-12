import mongoose, { Schema } from 'mongoose';
import { IBaseDocument } from './baseModel';

export type ReportMessageFrom = 'customer' | 'seller' | 'admin';
export type ReportStatus = 'open' | 'resolved' | 'rejected';

// Only 'product_quality' requires a verified purchase — every other category
// is about what's visible on the listing itself (photos, description,
// content), so anyone can report those without having bought anything.
export type ReportCategory =
  'misleading_listing' | 'counterfeit' | 'abusive_content' | 'product_quality' | 'other';

export const PURCHASE_REQUIRED_CATEGORIES: ReportCategory[] = ['product_quality'];

export interface IReportMessage {
  from: ReportMessageFrom;
  text: string;
  createdAt: Date;
}

export interface IReport extends IBaseDocument {
  reporterId: mongoose.Types.ObjectId;
  productId: mongoose.Types.ObjectId;
  sellerId: mongoose.Types.ObjectId;
  category: ReportCategory;
  reason: string;
  status: ReportStatus;
  messages: IReportMessage[];
  rejectionReason?: string;
}

const reportMessageSchema = new Schema<IReportMessage>(
  {
    from: { type: String, enum: ['customer', 'seller', 'admin'], required: true },
    text: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const ReportSchema = new Schema<IReport>(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    // Denormalized like Review.sellerId — survives even if the Product is
    // later tombstoned, and is what the open-report-count/threshold logic
    // groups by.
    sellerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    category: {
      type: String,
      enum: ['misleading_listing', 'counterfeit', 'abusive_content', 'product_quality', 'other'],
      required: true,
    },
    reason: { type: String, required: true, trim: true, maxlength: 1000 },
    status: { type: String, enum: ['open', 'resolved', 'rejected'], default: 'open' },
    messages: { type: [reportMessageSchema], default: [] },
    rejectionReason: { type: String, maxlength: 500 },
  },
  { timestamps: true },
);

ReportSchema.index({ sellerId: 1, status: 1 });
ReportSchema.index({ productId: 1 });
ReportSchema.index({ reporterId: 1 });
ReportSchema.index({ category: 1 });

export const Report =
  (mongoose.models.Report as mongoose.Model<IReport>) ||
  mongoose.model<IReport>('Report', ReportSchema);
