import { Product } from '../../../models/Product';

export const findProducts = async (
  filter: Record<string, any>,
  sortOption: Record<string, 1 | -1>,
  skip: number,
  limitNum: number,
): Promise<any[]> => {
  return Product.find(filter).sort(sortOption).skip(skip).limit(limitNum).lean();
};

export const countProducts = async (filter: Record<string, any>): Promise<number> => {
  return Product.countDocuments(filter);
};

export const findProductById = async (id: string): Promise<any> => {
  return Product.findById(id).lean();
};

export const findProductBySlug = async (slug: string): Promise<any> => {
  return Product.findOne({ slug }).lean();
};

export const findOneProduct = async (filter: Record<string, any>): Promise<any> => {
  return Product.findOne(filter).exec();
};

export const createProduct = async (data: any): Promise<any> => {
  return Product.create(data);
};

export const updateProductById = async (id: string, data: any): Promise<any> => {
  return Product.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const deleteProductById = async (id: string): Promise<any> => {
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
  items: { productId: string | any; quantity: number; total: number }[],
): Promise<void> => {
  for (const item of items) {
    await incrementProductStats(item.productId, item.quantity, -item.quantity, -item.total);
  }
};

export const updateProductRating = async (
  productId: string,
  rating: number,
  reviewCount: number,
): Promise<void> => {
  await Product.findByIdAndUpdate(productId, { rating, reviewCount }).exec();
};
