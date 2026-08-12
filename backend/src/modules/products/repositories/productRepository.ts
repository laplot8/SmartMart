import { FilterQuery, Types } from 'mongoose';
import { Product, IProduct } from '../../../models/Product';
import { ProductSearchStat } from '../../../models/ProductSearchStat';
import { reconcileStockStatus } from '../../../utils/stockStatus';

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

// Atomically reserves stock for an order line: the availability check and
// the decrement happen in a single conditional update (`stock: { $gte:
// quantity }` in the filter), so two concurrent orders for the last unit of
// the same product can't both read "1 in stock" and both succeed — the
// second one's filter simply won't match once the first has decremented it.
// Returns the updated product, or null if there wasn't enough stock at the
// moment of the write (the caller is expected to treat null as an
// out-of-stock failure, not silently ignore it).
export const reserveStock = async (
  id: string,
  quantity: number,
  color?: string,
): Promise<IProduct | null> => {
  if (quantity <= 0) return Product.findById(id).exec();

  if (color) {
    const hasTrackedVariant = await Product.exists({
      _id: id,
      variants: { $elemMatch: { color, stock: { $exists: true } } },
    });
    if (hasTrackedVariant) {
      const updated = await Product.findOneAndUpdate(
        { _id: id, variants: { $elemMatch: { color, stock: { $gte: quantity } } } },
        { $inc: { stock: -quantity, 'variants.$.stock': -quantity } },
        { new: true },
      ).exec();
      if (updated) await reconcileStockStatus(updated);
      return updated;
    }
  }

  const updated = await Product.findOneAndUpdate(
    { _id: id, stock: { $gte: quantity } },
    { $inc: { stock: -quantity } },
    { new: true },
  ).exec();
  if (updated) await reconcileStockStatus(updated);
  return updated;
};

export const incrementProductStats = async (
  id: string,
  stockInc: number,
  soldInc: number,
  revenueInc: number,
  color?: string,
): Promise<void> => {
  const updated = await Product.findByIdAndUpdate(
    id,
    { $inc: { stock: stockInc, totalSold: soldInc, totalRevenue: revenueInc } },
    { new: true },
  ).exec();
  // A variant only tracks its own stock if the seller explicitly set one
  // (undefined means "shares the base product stock" — see
  // IProductVariant) — the `'variants.stock': { $exists: true }` guard is
  // what keeps this a no-op for colors that don't track stock separately,
  // rather than accidentally creating a stray counter for them.
  if (color && stockInc !== 0) {
    await Product.updateOne(
      { _id: id, variants: { $elemMatch: { color, stock: { $exists: true } } } },
      { $inc: { 'variants.$.stock': stockInc } },
    ).exec();
  }
  // Only a stock change (not a pure sold/revenue reversal) can flip
  // in/out-of-stock status, but reconciling is cheap and idempotent either
  // way, so it's simplest to just always check.
  if (updated && stockInc !== 0) {
    await reconcileStockStatus(updated);
  }
};

// Cancellation only ever happens pre-delivery (see VALID_STATUS_TRANSITIONS
// — 'cancelled' isn't reachable from 'delivered'/'received'), at which point
// totalSold/totalRevenue were never incremented yet (that now happens on
// delivery, not on placement) — so cancelling only needs to give the stock
// back, not reverse sale stats that were never recorded.
export const restoreStockForOrder = async (
  items: {
    productId: string | { toString(): string };
    quantity: number;
    total: number;
    color?: string;
  }[],
): Promise<void> => {
  for (const item of items) {
    await incrementProductStats(item.productId.toString(), item.quantity, 0, 0, item.color);
  }
};

// Refunds are only requestable on delivered/received orders, i.e. after
// totalSold/totalRevenue were already recorded — approving one needs to
// both restock and reverse those stats.
export const reverseSaleForOrder = async (
  items: {
    productId: string | { toString(): string };
    quantity: number;
    total: number;
    color?: string;
  }[],
): Promise<void> => {
  for (const item of items) {
    await incrementProductStats(
      item.productId.toString(),
      item.quantity,
      -item.quantity,
      -item.total,
      item.color,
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
