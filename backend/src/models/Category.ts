import mongoose, { Schema } from 'mongoose';
import { IBaseDocument } from './baseModel';

export interface ICategory extends IBaseDocument {
  name: string;
  slug: string;
  description: string;
  parentId?: mongoose.Types.ObjectId;
  productCount: number;
  isActive: boolean;
  sortOrder: number;
  image?: string;
  imagePublicId?: string;
}

const CategorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true },
    description: { type: String, default: '' },
    parentId: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    productCount: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
    image: { type: String },
    imagePublicId: { type: String },
  },
  { timestamps: true },
);

CategorySchema.index({ slug: 1 }, { unique: true });
CategorySchema.index({ parentId: 1 });
CategorySchema.index({ isActive: 1, sortOrder: 1 });

export const Category =
  (mongoose.models.Category as mongoose.Model<ICategory>) ||
  mongoose.model<ICategory>('Category', CategorySchema);
