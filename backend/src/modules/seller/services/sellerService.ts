import { Types } from 'mongoose';
import { AppError } from '../../../errors';
import { escapeRegex } from '../../../utils/escape';
import { standardizeBrandName } from '../../../utils/brandName';
import { updateOrderStatus as orderUpdateStatus } from '../../orders/services/orderService';
import { penalizeSellerOrderCancellation } from '../../../utils/honorScore';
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
import { toImageDataUri } from '../../../utils/imageUpload';
import type { IProduct } from '../../../models/Product';
import { Product } from '../../../models/Product';
import { User } from '../../../models/User';
import { reconcileStockStatus } from '../../../utils/stockStatus';
import {
  AnalyticsPeriodQuery,
  RevenueBucketRow,
  resolveAnalyticsPeriod,
  trendPct,
  sumRevenueAndCount,
  getRevenueBuckets,
  bucketLabel,
  getOrderStatusDistribution,
  getCategoryPerformance,
  getTopBottomProducts,
  getRefundAnalytics,
} from '../../../utils/analyticsService';

interface ListQuery {
  page?: string;
  limit?: string;
  search?: string;
  status?: string;
}

// Deliberately excludes 'isFeatured': that's marketplace-wide placement, not
// something a seller should be able to grant themselves by just including it
// in a create/update request — there's currently no admin-side curation
// endpoint either, so until one exists this field simply isn't
// client-settable from either side.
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
    | 'tags'
    | 'status'
    | 'variants'
    | 'hasVariantPricing'
    | 'refundPeriodDays'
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
    tags,
    status,
    variants,
    hasVariantPricing,
    refundPeriodDays,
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
    tags: tags || [],
    variants: variants?.length ? variants.map((v) => ({ ...v, images: [] })) : undefined,
    hasVariantPricing: hasVariantPricing || false,
    refundPeriodDays: refundPeriodDays ?? 7,
  });

  await reconcileStockStatus(product);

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
    tags,
    status,
    variants,
    hasVariantPricing,
    refundPeriodDays,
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
  if (tags !== undefined) product.tags = tags;
  if (status !== undefined) product.status = status;
  if (hasVariantPricing !== undefined) product.hasVariantPricing = hasVariantPricing;
  if (refundPeriodDays !== undefined) product.refundPeriodDays = refundPeriodDays;
  // Merge by color rather than replacing wholesale — this endpoint never
  // carries variant images (those are managed one color at a time via
  // POST /seller/products/:id/variants/:color/images), so a submitted
  // variant list must preserve whatever images the matching existing color
  // already has instead of silently wiping them out.
  if (variants !== undefined) {
    const existingByColor = new Map((product.variants ?? []).map((v) => [v.color, v]));
    product.variants = variants.length
      ? variants.map((v) => ({ ...v, images: existingByColor.get(v.color)?.images ?? [] }))
      : undefined;
  }

  await sellerRepository.saveProduct(product);

  // Only fire when stock newly crosses into the low/out-of-stock range, not
  // on every subsequent edit while it stays there.
  if (stock !== undefined && stock <= LOW_STOCK_THRESHOLD && previousStock > LOW_STOCK_THRESHOLD) {
    notifyLowStock(product);
  }
  if (stock !== undefined) {
    await reconcileStockStatus(product);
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

// The forward fulfillment path a seller drives — 'received' isn't here
// since that's the customer's own action (see orderService.markOrderReceived),
// not something a seller sets.
const ORDER_FULFILLMENT_FLOW = ['placed', 'packed', 'shipped', 'delivered'];

// Mirrors the button-gating logic in SellerOrderDetailsScreen.tsx: a seller
// can only ever advance one step at a time, or cancel (allowed any time
// before delivery, since that's an exception path rather than a forward
// step) — never skip ahead or move backward. Enforced here too, not just in
// the UI, so the rule holds even against a direct API call.
const assertValidOrderTransition = (currentStatus: string, nextStatus: string): void => {
  if (
    currentStatus === 'cancelled' ||
    currentStatus === 'delivered' ||
    currentStatus === 'received'
  ) {
    throw new AppError(`Order is already ${currentStatus} and cannot be updated further`, 400);
  }
  if (nextStatus === 'cancelled') return;

  const currentIndex = ORDER_FULFILLMENT_FLOW.indexOf(currentStatus);
  const nextIndex = ORDER_FULFILLMENT_FLOW.indexOf(nextStatus);
  if (nextIndex !== currentIndex + 1) {
    throw new AppError(
      `Orders must progress one step at a time — cannot move from "${currentStatus}" to "${nextStatus}"`,
      400,
    );
  }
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

  assertValidOrderTransition(order.status, status);

  await orderUpdateStatus(orderId, status);

  const updated = await sellerRepository.findOrderByIdRaw(orderId);
  if (updated) {
    if (status === 'shipped') notifyOrderShipped(updated);
    else if (status === 'delivered') notifyOrderDelivered(updated);
    else if (status === 'cancelled') {
      notifyOrderCancelled(updated);
      // Awaited (not fire-and-forget) — honor score is core state the
      // seller can immediately go check (dashboard refocus, pull-to-
      // refresh), not a best-effort side channel. Returning before this
      // landed is what made a fast subsequent fetch see the pre-penalty
      // score, looking like it needed a logout/login to actually update.
      try {
        await penalizeSellerOrderCancellation(userId, orderId);
      } catch (err) {
        console.error('Failed to apply honor-score penalty for seller order cancellation:', err);
      }
    }
  }
  return { order: updated };
};

// Revenue only becomes withdrawable once the applicable refund window has
// fully elapsed — dynamic per product (Product.refundPeriodDays), never a
// hard-coded number. This also makes a separate "clawback after payout"
// mechanism unnecessary: `orderService.requestRefund` already refuses any
// refund request once the same window has closed, so an order can only
// reach 'available' here after it's no longer possible for a NEW refund to
// be requested against it. The one case that still needs excluding
// explicitly is a refund that was requested *before* the window closed and
// is still awaiting admin's approve/reject decision — that money stays held
// until it's resolved one way or the other, same as an approved (refunded)
// order stays excluded permanently.
export const computeAvailableBalance = async (userId: string) => {
  const allOrders = await sellerRepository.findSellerEarningsOrders({
    sellerId: userId,
    status: { $ne: 'cancelled' },
  });
  const deliveredOrders = allOrders.filter((o) => o.status === 'delivered' && o.deliveredAt);

  const refundPeriodByProduct = await getRefundPeriodMap(
    deliveredOrders.flatMap((o) => o.items.map((i) => i.productId.toString())),
  );

  const now = Date.now();
  const releasedOrders = deliveredOrders.filter((o) => {
    if (o.refundStatus === 'approved' || o.refundStatus === 'requested') return false;
    const refundPeriodDays = Math.min(
      ...o.items.map((i) => refundPeriodByProduct.get(i.productId.toString()) ?? 7),
    );
    const windowEndMs =
      new Date(o.deliveredAt as Date).getTime() + refundPeriodDays * 24 * 60 * 60 * 1000;
    return now >= windowEndMs;
  });

  const totalPaid = releasedOrders.reduce((sum, o) => sum + o.total, 0);
  // Revenue still inside its hold window (or awaiting a refund decision) —
  // surfaced separately so the seller-facing UI can show it as "pending"
  // rather than silently omitting it.
  const totalHeld = deliveredOrders
    .filter((o) => !releasedOrders.includes(o))
    .reduce((sum, o) => sum + o.total, 0);

  const { pending: pendingWithdrawals, paid: totalWithdrawn } =
    await sellerRepository.sumActiveWithdrawals(userId);
  const availableBalance = Math.max(0, totalPaid - pendingWithdrawals - totalWithdrawn);
  return { totalPaid, totalHeld, totalWithdrawn, availableBalance };
};

// Small helper: batch-fetch refundPeriodDays for a set of product ids,
// deduped, in one query.
const getRefundPeriodMap = async (productIds: string[]): Promise<Map<string, number>> => {
  const uniqueIds = [...new Set(productIds)];
  if (uniqueIds.length === 0) return new Map();
  const products = await Product.find({ _id: { $in: uniqueIds } })
    .select('refundPeriodDays')
    .lean();
  return new Map(products.map((p) => [String(p._id), p.refundPeriodDays ?? 7]));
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

  // Renamed from `earningStatus: 'paid' | 'pending'` — this is purely
  // per-order *delivery* state (has this order's revenue been realized
  // yet?), unrelated to `Withdrawal.status` ('pending' | 'approved' |
  // 'rejected' | 'paid'), which is the real seller-facing withdrawal-request
  // status shown elsewhere. Reusing "paid"/"pending" for both made two
  // different concepts look identical on related screens.
  const earnings = allOrders.map((order) => ({
    _id: order._id,
    date: order.createdAt,
    orderNumber: order.orderNumber,
    amount: order.total,
    deliveryStatus: order.status === 'delivered' ? 'delivered' : 'pending',
    paymentStatus: order.paymentStatus,
  }));

  // totalWithdrawn below is the seller's total *paid-out* withdrawals
  // (Withdrawal.status === 'paid'); reused below to attribute withdrawn
  // earnings to specific orders.
  const { totalPaid, totalHeld, totalWithdrawn, availableBalance } =
    await computeAvailableBalance(userId);

  // Withdrawal records aren't linked to specific orders — a withdrawal just
  // draws down the seller's pooled available balance (see
  // computeAvailableBalance) — so there's no explicit order reference to
  // filter on. The closest faithful attribution is FIFO: the seller's
  // oldest realized (delivered) earnings are treated as the ones already
  // paid out, up to however much has actually been paid via Withdrawals
  // with status 'paid'. An order only counts as withdrawn once its full
  // amount is covered by that cumulative paid total, so this never over-
  // claims an order whose earnings were only partially drawn down.
  const withdrawnOrderIds = new Set<string>();
  let cumulativeWithdrawn = 0;
  const deliveredOldestFirst = earnings
    .filter((e) => e.deliveryStatus === 'delivered')
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  for (const e of deliveredOldestFirst) {
    const runningTotal = cumulativeWithdrawn + e.amount;
    if (runningTotal > totalWithdrawn) break;
    cumulativeWithdrawn = runningTotal;
    withdrawnOrderIds.add(String(e._id));
  }

  let filtered = earnings;
  // `status=paid` is kept as the external filter name (matches the
  // frontend's existing "Paid" filter chip) but now maps onto the renamed
  // deliveryStatus field.
  if (earningFilter === 'paid') filtered = earnings.filter((e) => e.deliveryStatus === 'delivered');
  else if (earningFilter === 'pending')
    filtered = earnings.filter((e) => e.deliveryStatus === 'pending');
  else if (earningFilter === 'withdrawn')
    filtered = earnings.filter((e) => withdrawnOrderIds.has(String(e._id)));

  const totalPending = earnings
    .filter((e) => e.deliveryStatus === 'pending')
    .reduce((sum, e) => sum + e.amount, 0);

  const paginated = filtered.slice(skip, skip + limitNum);

  return {
    earnings: paginated,
    summary: {
      totalPaid,
      totalPending,
      // Delivered, but still inside the product's refund window (or a
      // refund request on it is still awaiting a decision) — not yet
      // withdrawable. Distinct from totalPending (not delivered at all).
      totalHeld,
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
  const scope = { sellerId: new Types.ObjectId(sellerId) };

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
    sellerUser,
  ] = await Promise.all([
    sumRevenueAndCount(scope),
    sumRevenueAndCount(scope, startOfThisMonth),
    sumRevenueAndCount(scope, startOfLastMonth, startOfThisMonth),
    sellerRepository.countActiveOrders(sellerId),
    sellerRepository.countSellerProducts({ sellerId }),
    sellerRepository.countSellerProducts({ sellerId, createdAt: { $lt: startOfThisMonth } }),
    sellerRepository.countUniqueCustomers(sellerId),
    sellerRepository.countUniqueCustomers(sellerId, startOfThisMonth),
    sellerRepository.countUniqueCustomers(sellerId, startOfLastMonth, startOfThisMonth),
    sellerRepository.getRecentOrders(sellerId, 5),
    User.findById(sellerId).select('honorScore').lean(),
  ]);

  const recentOrders = recentOrdersRaw.map((o) => {
    const populatedUser = o.userId as unknown as
      { firstName: string; lastName: string } | null | undefined;
    return {
      id: String(o._id),
      orderNumber: o.orderNumber,
      date: o.createdAt,
      customerName: populatedUser
        ? `${populatedUser.firstName} ${populatedUser.lastName}`
        : 'Unknown',
      total: o.total,
      status: o.status,
    };
  });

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
    honorScore: sellerUser?.honorScore ?? 100,
  };
};

export const getAnalytics = async (sellerId: string, query: AnalyticsPeriodQuery) => {
  const period = resolveAnalyticsPeriod(query);
  const scope = { sellerId: new Types.ObjectId(sellerId) };

  const [
    periodStats,
    totalProducts,
    revenueBucketsRaw,
    orderStatusRaw,
    categoryPerfRaw,
    topBottom,
    refundAnalytics,
    customers,
  ] = await Promise.all([
    sumRevenueAndCount(scope, period.from, period.to),
    sellerRepository.countSellerProducts({ sellerId }),
    getRevenueBuckets(scope, period.from, period.to, period.bucketUnit),
    getOrderStatusDistribution(scope, period.from, period.to),
    getCategoryPerformance(scope, period.from, period.to),
    getTopBottomProducts(scope, period.from, period.to, 5),
    getRefundAnalytics(scope, period.from, period.to),
    sellerRepository.countUniqueCustomers(sellerId, period.from, period.to),
  ]);

  const monthlyRevenue = revenueBucketsRaw.map((row: RevenueBucketRow) => ({
    month: bucketLabel(row, period.bucketUnit),
    revenue: row.revenue,
  }));
  const ordersChart = revenueBucketsRaw.map((row: RevenueBucketRow) => ({
    month: bucketLabel(row, period.bucketUnit),
    orders: row.orders,
  }));

  const mapProduct = (p: { _id: unknown; name: string; sold: number; revenue: number }) => ({
    productId: String(p._id),
    name: p.name,
    sold: p.sold,
    revenue: p.revenue,
  });

  return {
    revenue: periodStats.revenue,
    orders: periodStats.count,
    customers,
    products: totalProducts,
    revenueChartLabel: period.label,
    monthlyRevenue,
    ordersChartLabel: period.label,
    ordersChart,
    orderStatusDistribution: orderStatusRaw.map((s: { _id: string; count: number }) => ({
      status: s._id,
      count: s.count,
    })),
    categoryPerformance: categoryPerfRaw.map(
      (c: { _id: string; revenue: number; orderCount: number }) => ({
        category: c._id,
        revenue: c.revenue,
        orderCount: c.orderCount,
      }),
    ),
    topProducts: topBottom.top.map(mapProduct),
    bottomProducts: topBottom.bottom.map(mapProduct),
    refundAnalytics,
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
    files.map(async (file) => {
      const dataUri = await toImageDataUri(file);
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

// Colors are created name-only via createProduct/updateProduct; images for
// a given color are added afterward through this sub-resource, one color
// at a time — mirrors uploadProductImages above for the main gallery.
export const addVariantImages = async (
  userId: string,
  productId: string,
  color: string,
  files: { buffer: Buffer; originalname: string; mimetype: string }[],
) => {
  await assertNotSuspended(userId);

  const product = await sellerRepository.findProductById(productId);
  if (!product) throw new AppError('Product not found', 404);
  if (product.sellerId.toString() !== userId) throw new AppError('Unauthorized', 403);

  const variant = (product.variants ?? []).find((v) => v.color === color);
  if (!variant) throw new AppError(`No "${color}" variant exists on this product`, 404);

  const uploaded = await uploadFilesToCloudinary(files);
  variant.images = [...(variant.images ?? []), ...uploaded];
  await sellerRepository.saveProduct(product);

  return { product };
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

  const existingPending = await sellerRepository.findPendingWithdrawal(userId);
  if (existingPending) {
    throw new AppError(
      'You already have a withdrawal request awaiting processing. Wait for it to be resolved before requesting another.',
      409,
    );
  }

  const { availableBalance } = await computeAvailableBalance(userId);
  if (amount > availableBalance) {
    throw new AppError('Withdrawal amount exceeds your available balance', 400);
  }

  let withdrawal;
  try {
    withdrawal = await sellerRepository.createWithdrawal({
      sellerId: new Types.ObjectId(userId),
      amount,
      method,
      note,
      status: 'pending',
    });
  } catch (err) {
    // Belt-and-suspenders for the check above: a concurrent request that
    // slipped past the findPendingWithdrawal read before this one committed
    // is caught here by the partial unique index on { sellerId, status:
    // 'pending' } (see models/Withdrawal.ts) — that's the actual atomic
    // guard against double-submitting simultaneous withdrawal requests.
    if ((err as { code?: number }).code === 11000) {
      throw new AppError(
        'You already have a withdrawal request awaiting processing. Wait for it to be resolved before requesting another.',
        409,
      );
    }
    throw err;
  }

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
