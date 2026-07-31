import { FilterQuery } from 'mongoose';
import { Product, IProduct } from '../../../models/Product';

export const findProducts = async (
  filter: FilterQuery<IProduct>,
  sortOption: Record<string, 1 | -1>,
  skip: number,
  limitNum: number,
) => {
  return Product.find(filter).sort(sortOption).skip(skip).limit(limitNum).lean();
};

export const countProducts = async (filter: FilterQuery<IProduct>): Promise<number> => {
  return Product.countDocuments(filter);
};

export const findProductById = async (id: string) => {
  return Product.findById(id).lean();
};

export const findProductBySlug = async (slug: string) => {
  return Product.findOne({ slug }).lean();
};

export const findOneProduct = async (filter: FilterQuery<IProduct>) => {
  return Product.findOne(filter).exec();
};

export const createProduct = async (data: Partial<IProduct>) => {
  return Product.create(data);
};

export const updateProductById = async (id: string, data: Partial<IProduct>) => {
  return Product.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const deleteProductById = async (id: string) => {
  return Product.findByIdAndDelete(id).exec();
};

export const incrementProductStats = async (
  id: string,
  stockInc: number,
  soldInc: number,
  revenueInc: number,
): Promise<void> => {
  await Product.findByIdAndUpdate(id, {
    $inc: { stock: stockInc, totalSold: soldInc, totalRevenue: revenueInc },
  }).exec();
};

export const restoreStockForOrder = async (
  items: { productId: string | { toString(): string }; quantity: number; total: number }[],
): Promise<void> => {
  for (const item of items) {
    await incrementProductStats(
      item.productId.toString(),
      item.quantity,
      -item.quantity,
      -item.total,
    );
  }
};

export const updateProductRating = async (
  productId: string,
  rating: number,
  reviewCount: number,
): Promise<void> => {
  await Product.findByIdAndUpdate(productId, { rating, reviewCount }).exec();
};
