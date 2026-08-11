import { Types } from 'mongoose';
import { AppError } from '../../../errors';
import { escapeRegex } from '../../../utils/escape';
import { standardizeBrandName } from '../../../utils/brandName';
import { updateOrderStatus as orderUpdateStatus } from '../../orders/services/orderService';
import {
  notifyOrderShipped,
  notifyOrderDelivered,
  notifyOrderCancelled,
  notifyAdminWithdrawalRequest,
  notifyLowStock,
  notifyReportReply,
} from '../../../services/notificationService';
import * as sellerRepository from '../repositories/sellerRepository';
import * as reportRepository from '../../reports/repositories/reportRepository';
import cloudinary from '../../../config/cloudinary';
import type { IProduct } from '../../../models/Product';

interface ListQuery {
  page?: string;
  limit?: string;
  search?: string;
  status?: string;
}

type ProductBody = Partial<
  Pick<
    IProduct,
    | 'name'
    | 'description'
    | 'brand'
    | 'category'
    | 'costPrice'
    | 'retailPrice'
    | 'discountPercent'
    | 'unit'
    | 'stock'
    | 'images'
    | 'isFeatured'
    | 'tags'
    | 'status'
  >
>;

// The final/selling price is always derived here, never trusted directly
// from client input — mirrors how order creation re-derives price from the
// live product rather than trusting the client's cart snapshot.
const computeFinalPrice = (retailPrice: number, discountPercent: number): number => {
  if (!discountPercent || discountPercent <= 0) return retailPrice;
  const discounted = retailPrice - (retailPrice * discountPercent) / 100;
  return Math.round(discounted * 100) / 100;
};

// Deliberately narrow: only product create/update/image mutation calls this
// — order management and withdrawals must keep working for a suspended (or
// shop-deletion-pending) seller, they're still allowed to fulfil orders
// already placed and withdraw earnings already made.
const assertNotSuspended = async (userId: string): Promise<void> => {
  const user = await sellerRepository.findUserSuspension(userId);
  if (user?.suspension?.active && new Date(user.suspension.endsAt) > new Date()) {
    const until = new Date(user.suspension.endsAt).toLocaleDateString();
    throw new AppError(
      `Your account is suspended until ${until}. You can't add or edit products right now.`,
      403,
    );
  }
  if (user?.sellerSuspension?.active) {
    throw new AppError(
      "Your seller dashboard is locked. You can't add or edit products right now.",
      403,
    );
  }
  if (user?.sellerDeletion?.active) {
    throw new AppError(
      "Your shop is scheduled for deletion. You can't add or edit products right now.",
      403,
    );
  }
};

const generateSlug = (name: string): string => {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .replace(/-+/g, '-');
};

const generateSku = (name: string, sellerId: string): string => {
  const prefix = name.substring(0, 3).toUpperCase();
  const suffix = sellerId.substring(sellerId.length - 6);
  return `${prefix}-${suffix}-${Date.now()}`;
};

export const getMyProducts = async (userId: string, query: ListQuery) => {
  const { page = '1', limit = '20', search, status } = query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const filter: Record<string, unknown> = { sellerId: userId };
  if (status) filter.status = status;
  if (search) {
    const safe = escapeRegex(search);
    filter.$or = [
      { name: { $regex: safe, $options: 'i' } },
      { sku: { $regex: safe, $options: 'i' } },
    ];
  }

  const [products, total] = await Promise.all([
    sellerRepository.findSellerProducts(filter, skip, limitNum),
    sellerRepository.countSellerProducts(filter),
  ]);

  return {
    products,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const createProduct = async (
  userId: string,
  body: ProductBody,
  files?: { buffer: Buffer; originalname: string; mimetype: string }[],
) => {
  await assertNotSuspended(userId);

  const {
    name,
    description,
    brand,
    category,
    costPrice,
    retailPrice,
    discountPercent,
    unit,
    stock,
    images,
    isFeatured,
    tags,
    status,
  } = body;

  if (
    !name ||
    !category ||
    retailPrice === undefined ||
    costPrice === undefined ||
    !brand ||
    !description
  ) {
    throw new AppError(
      'Name, category, description, brand, cost price, and retail price are required',
      400,
    );
  }

  if (!files?.length && !images?.length) {
    throw new AppError('At least one product photo is required', 400);
  }

  // Upload before writing anything to the DB — if Cloudinary fails, this
  // throws and no product document is created, instead of leaving behind a
  // product with no images that the seller then has to notice and fix.
  const uploadedImages = files?.length ? await uploadFilesToCloudinary(files) : [];

  let slug = generateSlug(name);
  const existingSlug = await sellerRepository.findOneProduct({ slug });
  if (existingSlug) {
    slug = `${slug}-${Date.now()}`;
  }

  const sku = generateSku(name, userId);
  const resolvedDiscount = discountPercent ?? 0;

  const product = await sellerRepository.createProduct({
    name,
    slug,
    description,
    brand: standardizeBrandName(brand),
    category,
    costPrice,
    retailPrice,
    discountPercent: resolvedDiscount,
    price: computeFinalPrice(retailPrice, resolvedDiscount),
    unit: unit || 'pcs',
    stock: stock ?? 0,
    images: uploadedImages.length ? uploadedImages : images || [],
    sellerId: new Types.ObjectId(userId),
    sku,
    status: status || 'active',
    isFeatured: isFeatured || false,
    tags: tags || [],
  });

  return { product };
};

const LOW_STOCK_THRESHOLD = 5;

export const updateProduct = async (userId: string, productId: string, body: ProductBody) => {
  await assertNotSuspended(userId);

  const product = await sellerRepository.findProductById(productId);
  if (!product) throw new AppError('Product not found', 404);
  if (product.sellerId.toString() !== userId)
    throw new AppError('Unauthorized to update this product', 403);

  const {
    name,
    description,
    brand,
    category,
    costPrice,
    retailPrice,
    discountPercent,
    unit,
    stock,
    images,
    isFeatured,
    tags,
    status,
  } = body;

  const previousStock = product.stock;

  if (name !== undefined) {
    product.name = name;
    let slug = generateSlug(name);
    const existingSlug = await sellerRepository.findOneProduct({ slug, _id: { $ne: product._id } });
    if (existingSlug) {
      slug = `${slug}-${Date.now()}`;
    }
    product.slug = slug;
  }
  if (description !== undefined) product.description = description;
  if (brand !== undefined) product.brand = standardizeBrandName(brand);
  if (category !== undefined) product.category = category;
  if (costPrice !== undefined) product.costPrice = costPrice;
  if (retailPrice !== undefined) product.retailPrice = retailPrice;
  if (discountPercent !== undefined) product.discountPercent = discountPercent;
  if (unit !== undefined) product.unit = unit;
  // Re-derive the final price whenever either input to it changes, using
  // whatever is now current on the doc (freshly updated or pre-existing).
  if (retailPrice !== undefined || discountPercent !== undefined) {
    product.price = computeFinalPrice(product.retailPrice, product.discountPercent);
  }
  if (stock !== undefined) product.stock = stock;
  if (images !== undefined) product.images = images;
  if (isFeatured !== undefined) product.isFeatured = isFeatured;
  if (tags !== undefined) product.tags = tags;
  if (status !== undefined) product.status = status;

  await sellerRepository.saveProduct(product);

  // Only fire when stock newly crosses into the low/out-of-stock range, not
  // on every subsequent edit while it stays there.
  if (stock !== undefined && stock <= LOW_STOCK_THRESHOLD && previousStock > LOW_STOCK_THRESHOLD) {
    notifyLowStock(product);
  }

  return { product };
};

export const deleteProduct = async (userId: string, productId: string) => {
  const product = await sellerRepository.findProductById(productId);
  if (!product) throw new AppError('Product not found', 404);
  if (product.sellerId.toString() !== userId)
    throw new AppError('Unauthorized to delete this product', 403);
  await sellerRepository.deleteProduct(product);
};

export const getSellerOrders = async (userId: string, query: ListQuery) => {
  const { page = '1', limit = '20', search, status } = query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const filter: Record<string, unknown> = { sellerId: userId };
  if (status) filter.status = status;
  if (search) {
    filter.$or = [{ orderNumber: { $regex: escapeRegex(search), $options: 'i' } }];
  }

  const [orders, total] = await Promise.all([
    sellerRepository.findSellerOrders(filter, skip, limitNum),
    sellerRepository.countSellerOrders(filter),
  ]);

  return {
    orders,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const getSellerOrderById = async (userId: string, orderId: string) => {
  const order = await sellerRepository.findOrderById(orderId);
  if (!order) throw new AppError('Order not found', 404);
  if (order.sellerId.toString() !== userId) throw new AppError('Unauthorized', 403);
  return { order };
};

export const updateOrderStatus = async (userId: string, orderId: string, status: string) => {
  const validStatuses = ['placed', 'packed', 'shipped', 'delivered', 'cancelled'];
  if (!status || !validStatuses.includes(status)) {
    throw new AppError(`Invalid status. Valid values: ${validStatuses.join(', ')}`, 400);
  }

  const order = await sellerRepository.findOrderByIdRaw(orderId);
  if (!order) throw new AppError('Order not found', 404);
  if (order.sellerId.toString() !== userId)
    throw new AppError('Unauthorized to update this order', 403);

  await orderUpdateStatus(orderId, status);

  const updated = await sellerRepository.findOrderByIdRaw(orderId);
  if (updated) {
    if (status === 'shipped') notifyOrderShipped(updated);
    else if (status === 'delivered') notifyOrderDelivered(updated);
    else if (status === 'cancelled') notifyOrderCancelled(updated);
  }
  return { order: updated };
};

export const computeAvailableBalance = async (userId: string) => {
  const allOrders = await sellerRepository.findSellerEarningsOrders({
    sellerId: userId,
    status: { $ne: 'cancelled' },
  });
  const totalPaid = allOrders
    .filter((o) => o.status === 'delivered')
    .reduce((sum, o) => sum + o.total, 0);
  const { pending: pendingWithdrawals, paid: totalWithdrawn } =
    await sellerRepository.sumActiveWithdrawals(userId);
  const availableBalance = Math.max(0, totalPaid - pendingWithdrawals - totalWithdrawn);
  return { totalPaid, totalWithdrawn, availableBalance };
};

// A seller with unfinished business can't delete their shop (or their whole
// account, since that ends their seller-ness too) without leaving orders
// stranded or money unrecoverable — reuses the exact same primitives the
// earnings/withdrawal screens are built on. Exported for authService's
// account-deletion flow (both shop-only and full-account scopes).
export const assertSellerCanDeleteShop = async (userId: string): Promise<void> => {
  const activeOrders = await sellerRepository.countActiveOrders(userId);
  if (activeOrders > 0) {
    throw new AppError(
      `You have ${activeOrders} order(s) still in progress. Complete or cancel them before deleting your shop.`,
      400,
    );
  }

  const pendingWithdrawal = await sellerRepository.findPendingWithdrawal(userId);
  if (pendingWithdrawal) {
    throw new AppError(
      'You have a withdrawal request awaiting processing. Wait for it to be paid out before deleting your shop.',
      400,
    );
  }

  const { availableBalance } = await computeAvailableBalance(userId);
  if (availableBalance > 0) {
    throw new AppError(
      `You have $${availableBalance.toFixed(2)} in unwithdrawn earnings. Withdraw it before deleting your shop.`,
      400,
    );
  }
};

export const getSellerEarnings = async (userId: string, query: ListQuery) => {
  const { page = '1', limit = '20', status: earningFilter } = query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const filter: Record<string, unknown> = { sellerId: userId, status: { $ne: 'cancelled' } };
  const allOrders = await sellerRepository.findSellerEarningsOrders(filter);

  const earnings = allOrders.map((order) => ({
    _id: order._id,
    date: order.createdAt,
    orderNumber: order.orderNumber,
    amount: order.total,
    earningStatus: order.status === 'delivered' ? 'paid' : 'pending',
    paymentStatus: order.paymentStatus,
  }));

  let filtered = earnings;
  if (earningFilter === 'paid') filtered = earnings.filter((e) => e.earningStatus === 'paid');
  else if (earningFilter === 'pending')
    filtered = earnings.filter((e) => e.earningStatus === 'pending');
  else if (earningFilter === 'withdrawn') filtered = [];

  const totalPending = earnings
    .filter((e) => e.earningStatus === 'pending')
    .reduce((sum, e) => sum + e.amount, 0);
  const { totalPaid, totalWithdrawn, availableBalance } = await computeAvailableBalance(userId);

  const paginated = filtered.slice(skip, skip + limitNum);

  return {
    earnings: paginated,
    summary: {
      totalPaid,
      totalPending,
      totalWithdrawn,
      availableBalance,
    },
    pagination: {
      page: pageNum,
      limit: limitNum,
      total: filtered.length,
      pages: Math.ceil(filtered.length / limitNum),
    },
  };
};

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const trendPct = (current: number, previous: number): number => {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
};

// Drives the seller-area status banner: dashboard suspension and/or a
// pending shop deletion, both of which leave orders/withdrawals reachable
// but lock product create/edit (see assertNotSuspended).
export const getStatus = async (sellerId: string) => {
  const user = await sellerRepository.findUserSellerSuspension(sellerId);
  return {
    suspended: !!user?.sellerSuspension?.active,
    reason: user?.sellerSuspension?.reason ?? null,
    startedAt: user?.sellerSuspension?.startedAt ?? null,
    deletionPending: !!user?.sellerDeletion?.active,
    deletionReason: user?.sellerDeletion?.reason ?? null,
    deletionPurgeAt: user?.sellerDeletion?.purgeAt ?? null,
  };
};

export const getShopDeletionEligibility = async (
  sellerId: string,
): Promise<{ canDelete: boolean; blockReason?: string }> => {
  try {
    await assertSellerCanDeleteShop(sellerId);
    return { canDelete: true };
  } catch (err) {
    if (err instanceof AppError) return { canDelete: false, blockReason: err.message };
    throw err;
  }
};

export const getDashboard = async (sellerId: string) => {
  const now = new Date();
  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [
    allTime,
    thisMonth,
    lastMonth,
    activeOrders,
    totalProducts,
    productsLastMonth,
    totalCustomers,
    customersThisMonth,
    customersLastMonth,
    recentOrdersRaw,
  ] = await Promise.all([
    sellerRepository.sumRevenueAndCount(sellerId),
    sellerRepository.sumRevenueAndCount(sellerId, startOfThisMonth),
    sellerRepository.sumRevenueAndCount(sellerId, startOfLastMonth, startOfThisMonth),
    sellerRepository.countActiveOrders(sellerId),
    sellerRepository.countSellerProducts({ sellerId }),
    sellerRepository.countSellerProducts({ sellerId, createdAt: { $lt: startOfThisMonth } }),
    sellerRepository.countUniqueCustomers(sellerId),
    sellerRepository.countUniqueCustomers(sellerId, startOfThisMonth),
    sellerRepository.countUniqueCustomers(sellerId, startOfLastMonth, startOfThisMonth),
    sellerRepository.getRecentOrders(sellerId, 5),
  ]);

  const recentOrders = recentOrdersRaw.map((o: any) => ({
    id: String(o._id),
    orderNumber: o.orderNumber,
    date: o.createdAt,
    customerName: o.userId ? `${o.userId.firstName} ${o.userId.lastName}` : 'Unknown',
    total: o.total,
    status: o.status,
  }));

  return {
    totalRevenue: allTime.revenue,
    totalOrders: allTime.count,
    activeOrders,
    totalProducts,
    totalCustomers,
    revenueTrend: trendPct(thisMonth.revenue, lastMonth.revenue),
    ordersTrend: trendPct(thisMonth.count, lastMonth.count),
    customersTrend: trendPct(customersThisMonth, customersLastMonth),
    productsTrend: trendPct(totalProducts - productsLastMonth, productsLastMonth),
    recentOrders,
  };
};

export const getAnalytics = async (sellerId: string, period: string) => {
  const now = new Date();
  let from: Date;
  if (period === 'week') {
    from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else if (period === 'year') {
    from = new Date(now.getFullYear(), 0, 1);
  } else {
    from = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  // The revenue chart is bucketed to match the selected period — daily bars
  // for "week", monthly bars for "month", yearly bars for "year" — instead
  // of always showing the same fixed last-7-months window regardless of
  // what the seller picked.
  const revenueBucketsPromise =
    period === 'week'
      ? sellerRepository.getDailyRevenue(sellerId, 7)
      : period === 'year'
        ? sellerRepository.getYearlyRevenue(sellerId, 5)
        : sellerRepository.getMonthlyRevenue(sellerId, 7);

  const [periodStats, totalProducts, revenueBucketsRaw, topProductsRaw, statusCountsRaw] =
    await Promise.all([
      sellerRepository.sumRevenueAndCount(sellerId, from),
      sellerRepository.countSellerProducts({ sellerId }),
      revenueBucketsPromise,
      sellerRepository.getTopProducts(sellerId, 5),
      sellerRepository.getStatusCounts(sellerId),
    ]);

  const customers = await sellerRepository.countUniqueCustomers(sellerId, from);

  let monthlyRevenue: { month: string; revenue: number }[];
  let ordersChart: { month: string; orders: number }[];
  let revenueChartLabel: string;
  let ordersChartLabel: string;
  if (period === 'week') {
    const label = (d: any) => DAY_LABELS[new Date(d._id.year, d._id.month - 1, d._id.day).getDay()];
    monthlyRevenue = revenueBucketsRaw.map((d: any) => ({ month: label(d), revenue: d.revenue }));
    ordersChart = revenueBucketsRaw.map((d: any) => ({ month: label(d), orders: d.orders }));
    revenueChartLabel = 'Daily Revenue';
    ordersChartLabel = 'Daily Orders';
  } else if (period === 'year') {
    monthlyRevenue = revenueBucketsRaw.map((y: any) => ({
      month: String(y._id.year),
      revenue: y.revenue,
    }));
    ordersChart = revenueBucketsRaw.map((y: any) => ({
      month: String(y._id.year),
      orders: y.orders,
    }));
    revenueChartLabel = 'Yearly Revenue';
    ordersChartLabel = 'Yearly Orders';
  } else {
    monthlyRevenue = revenueBucketsRaw.map((m: any) => ({
      month: MONTH_LABELS[m._id.month - 1],
      revenue: m.revenue,
    }));
    ordersChart = revenueBucketsRaw.map((m: any) => ({
      month: MONTH_LABELS[m._id.month - 1],
      orders: m.orders,
    }));
    revenueChartLabel = 'Monthly Revenue';
    ordersChartLabel = 'Monthly Orders';
  }

  const topProducts = topProductsRaw.map((p: any) => ({
    name: p.name,
    sold: p.sold,
    revenue: p.revenue,
  }));

  const statusCounts: Record<string, number> = {};
  statusCountsRaw.forEach((s: any) => {
    statusCounts[s._id] = s.count;
  });

  return {
    revenue: periodStats.revenue,
    orders: periodStats.count,
    customers,
    products: totalProducts,
    monthlyRevenue,
    revenueChartLabel,
    ordersChart,
    ordersChartLabel,
    topProducts,
    statusCounts,
  };
};

export interface ShopProfileInput {
  name: string;
  description?: string;
  location?: string;
  email?: string;
  phone?: string;
  website?: string;
}

export const getShopProfile = async (sellerId: string) => {
  const user = await sellerRepository.findShopProfile(sellerId);
  if (!user) throw new AppError('User not found', 404);
  return (
    user.shopProfile || {
      name: `${user.firstName} ${user.lastName}'s Shop`,
      description: '',
      location: '',
      email: user.email,
      phone: user.phone || '',
      website: '',
    }
  );
};

export const updateShopProfile = async (sellerId: string, dto: ShopProfileInput) => {
  if (!dto.name || !dto.name.trim()) {
    throw new AppError('Shop name is required', 400);
  }
  const updated = await sellerRepository.saveShopProfile(sellerId, {
    name: dto.name,
    description: dto.description || '',
    location: dto.location || '',
    email: dto.email || '',
    phone: dto.phone || '',
    website: dto.website || '',
  });
  if (!updated) throw new AppError('User not found', 404);
  return updated.shopProfile;
};

export const getCustomers = async (sellerId: string) => {
  const customers = await sellerRepository.getCustomersAggregate(sellerId);
  return { customers };
};

const uploadFilesToCloudinary = async (
  files: { buffer: Buffer; originalname: string; mimetype: string }[],
): Promise<{ url: string; publicId: string }[]> => {
  const uploadResults = await Promise.all(
    files.map((file) => {
      const base64 = file.buffer.toString('base64');
      const dataUri = `data:${file.mimetype};base64,${base64}`;
      return cloudinary.uploader.upload(dataUri, {
        resource_type: 'image',
        folder: 'smartmart/products',
      });
    }),
  );
  return uploadResults.map((r) => ({ url: r.secure_url, publicId: r.public_id }));
};

export const uploadProductImages = async (
  userId: string,
  productId: string,
  files: { buffer: Buffer; originalname: string; mimetype: string }[],
) => {
  await assertNotSuspended(userId);

  const product = await sellerRepository.findProductById(productId);
  if (!product) throw new AppError('Product not found', 404);
  if (product.sellerId.toString() !== userId) throw new AppError('Unauthorized', 403);

  const images = await uploadFilesToCloudinary(files);
  return sellerRepository.addImageUrls(productId, images);
};

export const removeProductImage = async (userId: string, productId: string, imageUrl: string) => {
  await assertNotSuspended(userId);

  const product = await sellerRepository.findProductById(productId);
  if (!product) throw new AppError('Product not found', 404);
  if (product.sellerId.toString() !== userId) throw new AppError('Unauthorized', 403);
  if (!imageUrl) throw new AppError('imageUrl is required', 400);

  const image = product.images.find((img) => img.url === imageUrl);
  if (image) {
    try {
      await cloudinary.uploader.destroy(image.publicId);
    } catch (err) {
      console.error('SellerService: Failed to delete product image from Cloudinary', err);
    }
  }

  return sellerRepository.removeImageUrl(productId, imageUrl);
};

export const createWithdrawal = async (
  userId: string,
  body: { amount?: number; method?: string; note?: string },
) => {
  const { amount, method, note } = body;
  if (!amount || amount <= 0) throw new AppError('A valid amount is required', 400);

  const { availableBalance } = await computeAvailableBalance(userId);
  if (amount > availableBalance) {
    throw new AppError('Withdrawal amount exceeds your available balance', 400);
  }

  const withdrawal = await sellerRepository.createWithdrawal({
    sellerId: new Types.ObjectId(userId),
    amount,
    method,
    note,
    status: 'pending',
  });

  notifyAdminWithdrawalRequest(withdrawal);

  return { withdrawal };
};

export const getMyWithdrawals = async (userId: string, query: ListQuery) => {
  const { page = '1', limit = '20' } = query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [withdrawals, total] = await Promise.all([
    sellerRepository.findWithdrawalsBySeller(userId, skip, limitNum),
    sellerRepository.countWithdrawalsBySeller(userId),
  ]);

  return {
    withdrawals,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const getMyReports = async (
  userId: string,
  query: { page?: string; limit?: string; status?: string; category?: string },
) => {
  const { page = '1', limit = '20', status, category } = query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const filter: Record<string, unknown> = { sellerId: userId };
  if (status) filter.status = status;
  if (category) filter.category = category;

  const [reports, total] = await Promise.all([
    reportRepository.findReportsForSeller(filter, skip, limitNum),
    reportRepository.countReportsForSeller(filter),
  ]);

  return {
    reports,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const replyToReport = async (userId: string, reportId: string, text: string) => {
  const report = await reportRepository.findReportById(reportId);
  if (!report) throw new AppError('Report not found', 404);
  if (report.sellerId.toString() !== userId) throw new AppError('Unauthorized', 403);

  const updated = await reportRepository.addMessage(reportId, 'seller', text);
  await notifyReportReply(updated!, 'seller');

  return { report: updated };
};
