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

export const findSellerEarningsOrders = async (filter: FilterQuery<IOrder>) => {
  return Order.find(filter).sort({ createdAt: -1 }).lean();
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

export const sumRevenueAndCount = async (
  sellerId: string,
  from?: Date,
  to?: Date,
): Promise<{ revenue: number; count: number }> => {
  const match: FilterQuery<IOrder> = {
    sellerId: new Types.ObjectId(sellerId),
    status: { $in: ['delivered', 'received'] },
  };
  if (from || to) {
    match.createdAt = {};
    if (from) (match.createdAt as Record<string, Date>).$gte = from;
    if (to) (match.createdAt as Record<string, Date>).$lt = to;
  }
  const result = await Order.aggregate([
    { $match: match },
    { $group: { _id: null, revenue: { $sum: '$total' }, count: { $sum: 1 } } },
  ]);
  return result[0]
    ? { revenue: result[0].revenue, count: result[0].count }
    : { revenue: 0, count: 0 };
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

export const getMonthlyRevenue = async (sellerId: string, months: number) => {
  const from = new Date();
  from.setMonth(from.getMonth() - (months - 1));
  from.setDate(1);
  from.setHours(0, 0, 0, 0);

  return Order.aggregate([
    {
      $match: {
        sellerId: new Types.ObjectId(sellerId),
        // Revenue is only real once an order is delivered — a placed/
        // packed/shipped order can still be cancelled before then.
        status: { $in: ['delivered', 'received'] },
        createdAt: { $gte: from },
      },
    },
    {
      $group: {
        _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
        revenue: { $sum: '$total' },
        orders: { $sum: 1 },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } },
  ]);
};

export const getDailyRevenue = async (sellerId: string, days: number) => {
  const from = new Date();
  from.setDate(from.getDate() - (days - 1));
  from.setHours(0, 0, 0, 0);

  return Order.aggregate([
    {
      $match: {
        sellerId: new Types.ObjectId(sellerId),
        // Revenue is only real once an order is delivered — a placed/
        // packed/shipped order can still be cancelled before then.
        status: { $in: ['delivered', 'received'] },
        createdAt: { $gte: from },
      },
    },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' },
        },
        revenue: { $sum: '$total' },
        orders: { $sum: 1 },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } },
  ]);
};

export const getYearlyRevenue = async (sellerId: string, years: number) => {
  const from = new Date();
  from.setFullYear(from.getFullYear() - (years - 1), 0, 1);
  from.setHours(0, 0, 0, 0);

  return Order.aggregate([
    {
      $match: {
        sellerId: new Types.ObjectId(sellerId),
        // Revenue is only real once an order is delivered — a placed/
        // packed/shipped order can still be cancelled before then.
        status: { $in: ['delivered', 'received'] },
        createdAt: { $gte: from },
      },
    },
    {
      $group: {
        _id: { year: { $year: '$createdAt' } },
        revenue: { $sum: '$total' },
        orders: { $sum: 1 },
      },
    },
    { $sort: { '_id.year': 1 } },
  ]);
};

export const getTopProducts = async (sellerId: string, limit: number) => {
  return Order.aggregate([
    {
      $match: {
        sellerId: new Types.ObjectId(sellerId),
        status: { $in: ['delivered', 'received'] },
      },
    },
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.productId',
        name: { $first: '$items.name' },
        sold: { $sum: '$items.quantity' },
        revenue: { $sum: '$items.total' },
      },
    },
    { $sort: { revenue: -1 } },
    { $limit: limit },
  ]);
};

export const getStatusCounts = async (sellerId: string) => {
  return Order.aggregate([
    { $match: { sellerId: new Types.ObjectId(sellerId) } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);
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
