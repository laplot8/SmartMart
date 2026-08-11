import mongoose, { Schema } from 'mongoose';
import { IBaseDocument } from './baseModel';

export interface IBanner extends IBaseDocument {
  imageUrl: string;
  publicId: string;
}

const BannerSchema = new Schema<IBanner>(
  {
    imageUrl: { type: String, required: true },
    publicId: { type: String, required: true },
  },
  { timestamps: true },
);

export const Banner =
  (mongoose.models.Banner as mongoose.Model<IBanner>) ||
  mongoose.model<IBanner>('Banner', BannerSchema);
