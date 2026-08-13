import { FilterQuery, Types } from 'mongoose';
import { Product, IProduct, IProductImage } from '../../../models/Product';
import { Order, IOrder } from '../../../models/Order';
import { User, IShopProfile } from '../../../models/User';
import { Withdrawal, IWithdrawal } from '../../../models/Withdrawal';

export const findUserSuspension = async (userId: string) => {
  return User.findById(userId).select('suspension sellerSuspension sellerDeletion').lean();
};

export const findUserSellerSuspension = async (userId: string) => {
  return User.findById(userId).select('sellerSuspension sellerDeletion').lean();
};

export const findSellerProducts = async (
  filter: FilterQuery<IProduct>,
  skip: number,
  limitNum: number,
) => {
  // `costPrice` is `select: false` on the schema (never exposed to
  // customer-facing product reads) — explicitly opted back in here since
  // this is the seller viewing/editing their own products.
  return Product.find(filter)
    .select('+costPrice')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .lean();
};

export const countSellerProducts = async (filter: FilterQuery<IProduct>): Promise<number> => {
  return Product.countDocuments(filter);
};

export const findProductById = async (id: string) => {
  return Product.findById(id).exec();
};

export const createProduct = async (data: Partial<IProduct>) => {
  return Product.create(data);
};

export const saveProduct = async (product: { save: () => Promise<unknown> }) => {
  return product.save();
};

export const deleteProduct = async (product: {
  deleteOne: () => Promise<unknown>;
}): Promise<void> => {
  await product.deleteOne();
};

export const findOneProduct = async (filter: FilterQuery<IProduct>) => {
  return Product.findOne(filter).exec();
};

export const findSellerOrders = async (
  filter: FilterQuery<IOrder>,
  skip: number,
  limitNum: number,
) => {
  return Order.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('userId', 'firstName lastName email')
    .lean();
};

export const countSellerOrders = async (filter: FilterQuery<IOrder>): Promise<number> => {
  return Order.countDocuments(filter);
};

export const findOrderById = async (id: string) => {
  return Order.findById(id).populate('userId', 'firstName lastName email').lean();
};

export const findOrderByIdRaw = async (id: string) => {
  return Order.findById(id).exec();
};

// Both callers (computeAvailableBalance, getSellerEarnings) need the
// seller's *entire* non-cancelled order history in one pass — the FIFO
// withdrawn-attribution and refund-hold-window math are both inherently
// sequential over the full set, not something a single page can answer in
// isolation. So this can't paginate at the DB level the way a plain list
// screen can. What it *can* do: only pull the handful of fields either
// computation actually reads (not full item details, shipping address,
// notes, ...), and cap at a count no real seller's history should ever
// reach, as a safety net against unbounded growth rather than a page size.
const SELLER_EARNINGS_SAFETY_LIMIT = 5000;

export const findSellerEarningsOrders = async (filter: FilterQuery<IOrder>) => {
  return Order.find(filter)
    .select(
      'createdAt orderNumber total status paymentStatus refundStatus deliveredAt items.productId',
    )
    .sort({ createdAt: -1 })
    .limit(SELLER_EARNINGS_SAFETY_LIMIT)
    .lean();
};

export const addImageUrls = async (productId: string, images: IProductImage[]) => {
  return Product.findByIdAndUpdate(
    productId,
    { $push: { images: { $each: images } } },
    { new: true },
  ).exec();
};

export const removeImageUrl = async (productId: string, imageUrl: string) => {
  return Product.findByIdAndUpdate(
    productId,
    { $pull: { images: { url: imageUrl } } },
    { new: true },
  ).exec();
};

export const countActiveOrders = async (sellerId: string): Promise<number> => {
  return Order.countDocuments({
    sellerId: new Types.ObjectId(sellerId),
    status: { $nin: ['delivered', 'received', 'cancelled'] },
  });
};

export const countUniqueCustomers = async (
  sellerId: string,
  from?: Date,
  to?: Date,
): Promise<number> => {
  const match: FilterQuery<IOrder> = { sellerId: new Types.ObjectId(sellerId) };
  if (from || to) {
    match.createdAt = {};
    if (from) (match.createdAt as Record<string, Date>).$gte = from;
    if (to) (match.createdAt as Record<string, Date>).$lt = to;
  }
  const ids = await Order.distinct('userId', match);
  return ids.length;
};

export const getRecentOrders = async (sellerId: string, limit: number) => {
  return Order.find({ sellerId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('userId', 'firstName lastName')
    .lean();
};

export const findShopProfile = async (sellerId: string) => {
  const user = await User.findById(sellerId)
    .select('shopProfile firstName lastName email phone')
    .lean();
  return user;
};

export const saveShopProfile = async (sellerId: string, profile: IShopProfile) => {
  return User.findByIdAndUpdate(
    sellerId,
    { $set: { shopProfile: profile } },
    { new: true, runValidators: true },
  )
    .select('shopProfile')
    .lean();
};

export const createWithdrawal = async (data: Partial<IWithdrawal>) => {
  return Withdrawal.create(data);
};

export const findPendingWithdrawal = async (sellerId: string) => {
  return Withdrawal.findOne({ sellerId, status: 'pending' }).lean();
};

export const findWithdrawalsBySeller = async (sellerId: string, skip: number, limitNum: number) => {
  return Withdrawal.find({ sellerId }).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean();
};

export const countWithdrawalsBySeller = async (sellerId: string): Promise<number> => {
  return Withdrawal.countDocuments({ sellerId });
};

export const sumActiveWithdrawals = async (
  sellerId: string,
): Promise<{ pending: number; paid: number }> => {
  const result = await Withdrawal.aggregate([
    {
      $match: {
        sellerId: new Types.ObjectId(sellerId),
        status: { $in: ['pending', 'approved', 'paid'] },
      },
    },
    { $group: { _id: '$status', total: { $sum: '$amount' } } },
  ]);
  let pending = 0;
  let paid = 0;
  for (const row of result) {
    if (row._id === 'paid') paid += row.total;
    else pending += row.total;
  }
  return { pending, paid };
};

// Like findOrdersByUserId (My Orders), this screen's search box filters
// client-side across the whole fetched list, so it can't switch to
// server-side paging without also moving search server-side. The $group
// stage itself already does the heavy aggregation work in MongoDB, not by
// materializing every raw order in Node — what's actually unbounded is the
// *output* row count (one row per distinct customer), so cap that at a
// safety limit far beyond what any real seller's customer base reaches.
const SELLER_CUSTOMERS_SAFETY_LIMIT = 500;

export const getCustomersAggregate = async (sellerId: string) => {
  const grouped = await Order.aggregate([
    { $match: { sellerId: new Types.ObjectId(sellerId) } },
    {
      $group: {
        _id: '$userId',
        totalOrders: { $sum: 1 },
        totalSpent: { $sum: '$total' },
        lastOrderDate: { $max: '$createdAt' },
      },
    },
    { $sort: { totalSpent: -1 } },
    { $limit: SELLER_CUSTOMERS_SAFETY_LIMIT },
  ]);

  const userIds = grouped.map((g) => g._id);
  const users = await User.find({ _id: { $in: userIds } })
    .select('firstName lastName email phone createdAt')
    .lean();
  const userMap = new Map(users.map((u) => [String(u._id), u]));

  return grouped.map((g) => {
    const user = userMap.get(String(g._id));
    return {
      id: String(g._id),
      name: user ? `${user.firstName} ${user.lastName}` : 'Unknown',
      email: user?.email || '',
      phone: user?.phone || '',
      totalOrders: g.totalOrders,
      totalSpent: g.totalSpent,
      lastOrderDate: g.lastOrderDate,
      joinDate: user?.createdAt || null,
    };
  });
};
