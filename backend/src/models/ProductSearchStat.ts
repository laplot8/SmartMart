import mongoose, { Schema } from 'mongoose';
import { IBaseDocument } from './baseModel';

// One row per (product, calendar day) — counts how many searches that day
// actually matched this product's name. Powers "Popular Searches": a
// product only ever appears there once its same-day count crosses the
// threshold, never just because a term was typed a lot with no real match.
export interface IProductSearchStat extends IBaseDocument {
  productId: mongoose.Types.ObjectId;
  date: string; // UTC calendar day, 'YYYY-MM-DD'
  count: number;
}

const ProductSearchStatSchema = new Schema<IProductSearchStat>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    date: { type: String, required: true },
    count: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

ProductSearchStatSchema.index({ productId: 1, date: 1 }, { unique: true });
ProductSearchStatSchema.index({ date: 1, count: -1 });

export const ProductSearchStat =
  (mongoose.models.ProductSearchStat as mongoose.Model<IProductSearchStat>) ||
  mongoose.model<IProductSearchStat>('ProductSearchStat', ProductSearchStatSchema);
