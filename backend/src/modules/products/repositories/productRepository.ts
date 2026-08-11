import { FilterQuery, Types } from 'mongoose';
import { Product, IProduct } from '../../../models/Product';
import { ProductSearchStat } from '../../../models/ProductSearchStat';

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

export const sampleProducts = async (
  filter: FilterQuery<IProduct>,
  size: number,
): Promise<IProduct[]> => {
  if (size <= 0) return [];
  return Product.aggregate([{ $match: filter }, { $sample: { size } }]);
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

// Cancellation only ever happens pre-delivery (see VALID_STATUS_TRANSITIONS
// — 'cancelled' isn't reachable from 'delivered'/'received'), at which point
// totalSold/totalRevenue were never incremented yet (that now happens on
// delivery, not on placement) — so cancelling only needs to give the stock
// back, not reverse sale stats that were never recorded.
export const restoreStockForOrder = async (
  items: { productId: string | { toString(): string }; quantity: number; total: number }[],
): Promise<void> => {
  for (const item of items) {
    await incrementProductStats(item.productId.toString(), item.quantity, 0, 0);
  }
};

// Refunds are only requestable on delivered/received orders, i.e. after
// totalSold/totalRevenue were already recorded — approving one needs to
// both restock and reverse those stats.
export const reverseSaleForOrder = async (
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

export const findProductsByIds = async (ids: Array<Types.ObjectId | string>) => {
  return Product.find({
    _id: { $in: ids },
    status: 'active',
    isDeleted: { $ne: true },
    hiddenByAccountAction: { $ne: true },
  }).lean();
};

export const incrementProductSearchCount = async (
  productId: string,
  date: string,
): Promise<void> => {
  await ProductSearchStat.findOneAndUpdate(
    { productId, date },
    { $inc: { count: 1 } },
    { upsert: true },
  ).exec();
};

// Sums each product's daily counts across a rolling window (e.g. the last 7
// calendar days) rather than looking at a single day in isolation, so
// "Popular Searches" reflects sustained interest over the past week and
// reranks smoothly as the window rolls forward one day at a time.
export const findTopProductSearchStatsInRange = async (
  fromDate: string,
  toDate: string,
  limit: number,
): Promise<Array<{ productId: Types.ObjectId; totalCount: number }>> => {
  return ProductSearchStat.aggregate([
    { $match: { date: { $gte: fromDate, $lte: toDate } } },
    { $group: { _id: '$productId', totalCount: { $sum: '$count' } } },
    { $sort: { totalCount: -1 } },
    { $limit: limit },
    { $project: { _id: 0, productId: '$_id', totalCount: 1 } },
  ]);
};
