import { Types } from 'mongoose';
import { AppError } from '../../../errors';
import { escapeRegex } from '../../../utils/escape';
import { reverseSaleForOrder } from '../../../utils/orderStatus';
import { toImageDataUri } from '../../../utils/imageUpload';
import {
  notifyRefundStatusChange,
  notifyWithdrawalStatusChange,
  notifySellerApprovalStatus,
  notifyBroadcast,
  notifyReportReply,
  notifySellerApplicationApproved,
  notifySellerApplicationRejected,
  notifySellerStrikeWarning,
  notifyChurnOffer,
  notifyReportRejected,
  BroadcastAudience,
} from '../../../services/notificationService';
import * as adminRepository from '../repositories/adminRepository';
import * as reportRepository from '../../reports/repositories/reportRepository';
import { softDeleteUser, recoverDeletion } from '../../../utils/accountDeletion';
import {
  sendSellerApplicationApprovedEmail,
  sendSellerApplicationRejectedEmail,
} from '../../../utils/accountEmails';
import { penalizeRejectedReport, getHonorScoreHistory } from '../../../utils/honorScore';
import {
  applySuspension,
  liftSuspension,
  applySellerSuspension,
  liftSellerSuspension,
} from '../../../utils/suspensionService';
import cloudinary from '../../../config/cloudinary';
import { IUser } from '../../../models/User';
import { ReportCategory } from '../../../models/Report';
import { ICategory } from '../../../models/Category';
import { ICoupon, CouponDiscountType, CouponStatus } from '../../../models/Coupon';
import { IProduct } from '../../../models/Product';
import { refundCategoryLabel } from '../../../utils/refundCategory';
import { cancelCategoryLabel } from '../../../utils/cancelCategory';
import { generateUniqueCouponCode } from '../../../utils/couponService';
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
  getNewVsReturningCustomers,
} from '../../../utils/analyticsService';

interface PaginationQuery {
  page?: string | number;
  limit?: string | number;
}

interface AdminListQuery extends PaginationQuery {
  search?: string;
  role?: string;
  status?: string;
  category?: string;
  paymentStatus?: string;
}

const paginate = (query: PaginationQuery) => {
  const pageNum = Math.max(1, parseInt(query.page as string, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(query.limit as string, 10) || 20));
  const skip = (pageNum - 1) * limitNum;
  return { pageNum, limitNum, skip };
};

// Shared by getUsers (list) and getUserById (single, used for notification
// deep-links) so both return the same row shape the frontend expects.
// Typed against a lean() result (not the full IUser Document) since both
// callers pass .lean() query results.
type LeanUserRow = Pick<
  IUser,
  | 'firstName'
  | 'lastName'
  | 'email'
  | 'phone'
  | 'role'
  | 'status'
  | 'createdAt'
  | 'lastLoginAt'
  | 'lastActiveAt'
  | 'isEmailVerified'
  | 'suspension'
  | 'honorScore'
> & { _id: unknown };

// A user counts as "active" if they've actually used the app (any
// authenticated request — see middlewares/authenticate.ts, which is what
// keeps lastActiveAt fresh) within this window. `lastLoginAt` alone isn't
// enough: access tokens silently refresh for weeks without a real login,
// so someone using the app daily could still show a lastLoginAt from
// months ago. lastLoginAt/createdAt are only the fallback for accounts
// that predate this field or have never made an authenticated request.
const ACTIVITY_WINDOW_DAYS = 7;

const resolveLastActiveAt = (u: LeanUserRow): Date =>
  u.lastActiveAt || u.lastLoginAt || u.createdAt;

const mapUserRow = (u: LeanUserRow) => {
  const lastActiveAt = resolveLastActiveAt(u);
  const daysSinceActive = Math.floor(
    (Date.now() - new Date(lastActiveAt).getTime()) / (24 * 60 * 60 * 1000),
  );
  return {
    _id: u._id,
    name: `${u.firstName} ${u.lastName}`,
    email: u.email,
    phone: u.phone || '',
    role: u.role,
    status: u.status,
    joinDate: u.createdAt,
    lastLogin: lastActiveAt,
    isActive: daysSinceActive <= ACTIVITY_WINDOW_DAYS,
    totalOrders: 0,
    totalSpent: 0,
    isEmailVerified: u.isEmailVerified,
    honorScore: u.honorScore ?? 100,
    suspension: u.suspension?.active
      ? { endsAt: u.suspension.endsAt, reason: u.suspension.reason }
      : null,
  };
};

export const getUsers = async (query: AdminListQuery) => {
  const { page = '1', limit = '20', search, role, status } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, unknown> = { isDeleted: { $ne: true } };
  if (role) filter.role = role;
  if (status) filter.status = status;
  if (search) {
    filter.$or = [
      { firstName: { $regex: escapeRegex(search), $options: 'i' } },
      { lastName: { $regex: escapeRegex(search), $options: 'i' } },
      { email: { $regex: escapeRegex(search), $options: 'i' } },
    ];
  }

  const [users, total] = await Promise.all([
    adminRepository.findUsers(filter, skip, limitNum),
    adminRepository.countUsers(filter),
  ]);

  return {
    users: users.map(mapUserRow),
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const getUserById = async (id: string) => {
  const user = await adminRepository.findUserById(id);
  if (!user) throw new AppError('User not found', 404);
  return { user: mapUserRow(user) };
};

export const getUserHonorScoreHistory = async (id: string) => {
  const user = await adminRepository.findUserById(id);
  if (!user) throw new AppError('User not found', 404);
  const history = await getHonorScoreHistory(id);
  return { score: user.honorScore ?? 100, history };
};

const INTEREST_TOP_LIMIT = 5;

// Admin-facing view of the interest-tracking system (see utils/interests.ts)
// — every user with at least one non-zero interest score, their top
// categories ranked by weight, and a coarse "strength" bucket so the list is
// scannable without the admin having to eyeball raw weight numbers.
export const getUserInterests = async (query: AdminListQuery) => {
  const { page = '1', limit = '20', search, role } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, unknown> = { isDeleted: { $ne: true } };
  if (role) filter.role = role;
  if (search) {
    filter.$or = [
      { firstName: { $regex: escapeRegex(search), $options: 'i' } },
      { lastName: { $regex: escapeRegex(search), $options: 'i' } },
      { email: { $regex: escapeRegex(search), $options: 'i' } },
    ];
  }

  const [users, total] = await Promise.all([
    adminRepository.findUsersWithInterests(filter, skip, limitNum),
    adminRepository.countUsersWithInterests(filter),
  ]);

  const rows = users.map((u) => {
    const interests = (u.interests || {}) as Record<string, number>;
    const ranked = Object.entries(interests)
      .filter(([, score]) => score > 0)
      .sort((a, b) => b[1] - a[1]);
    const topScore = ranked[0]?.[1] ?? 0;
    const strength: 'high' | 'medium' | 'low' =
      topScore >= 15 ? 'high' : topScore >= 5 ? 'medium' : 'low';

    return {
      _id: u._id,
      name: `${u.firstName} ${u.lastName}`,
      email: u.email,
      role: u.role,
      interests: ranked
        .slice(0, INTEREST_TOP_LIMIT)
        .map(([category, score]) => ({ category, score })),
      strength,
    };
  });

  return {
    users: rows,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

// Customers who haven't actually used the app in a while, for the
// win-back-offer flow — same lastActiveAt-first signal as mapUserRow's
// isActive (see resolveLastActiveAt), just queried the other direction
// with a caller-chosen cutoff instead of the fixed 7-day activity window.
export const getChurnedCustomers = async (query: { minDays?: string }) => {
  const minDays = Math.max(1, parseInt(query.minDays as string, 10) || 10);
  const cutoff = new Date(Date.now() - minDays * 24 * 60 * 60 * 1000);

  // $expr lets the "which field actually represents this user's last
  // activity" fallback (lastActiveAt -> lastLoginAt -> createdAt) live in
  // the query itself, so it stays in lockstep with resolveLastActiveAt
  // instead of two copies of the same fallback chain drifting apart.
  const filter = {
    role: 'customer',
    isDeleted: { $ne: true },
    $expr: {
      $lte: [{ $ifNull: ['$lastActiveAt', { $ifNull: ['$lastLoginAt', '$createdAt'] }] }, cutoff],
    },
  };

  const users = await adminRepository.findUsers(filter, 0, 500);
  const now = Date.now();

  const customers = users
    .map((u) => {
      const lastActiveAt = resolveLastActiveAt(u);
      const daysInactive = Math.floor(
        (now - new Date(lastActiveAt).getTime()) / (24 * 60 * 60 * 1000),
      );
      return {
        _id: u._id,
        name: `${u.firstName} ${u.lastName}`,
        email: u.email,
        lastActiveAt,
        daysInactive,
      };
    })
    .sort((a, b) => b.daysInactive - a.daysInactive);

  return { customers };
};

// Generates a real, redeemable coupon scoped to exactly the selected
// customers (Coupon.eligibleUserIds) — not just a notification that says
// "here's a discount". usageLimit = userIds.length caps total redemptions
// at one per selected customer; couponService.validateCoupon separately
// enforces the eligibility list and the per-user single-use rule (via the
// Order history lookup), so a non-selected user can never redeem it and a
// selected user can't redeem it twice. The notification text is generated
// here rather than typed by the admin, so it can never drift from what the
// coupon actually grants.
export const sendChurnCouponOffer = async (body: {
  userIds?: string[];
  discountType?: CouponDiscountType;
  discountValue?: number;
  minPurchase?: number;
  validDays?: number;
  message?: string;
}) => {
  const { userIds, discountType, discountValue, minPurchase = 0, validDays = 30, message } = body;
  if (!userIds || userIds.length === 0) {
    throw new AppError('Select at least one customer', 400);
  }
  if (!discountType || !discountValue || discountValue <= 0) {
    throw new AppError('A valid discount is required', 400);
  }
  if (discountType === 'percentage' && discountValue > 100) {
    throw new AppError('A percentage discount cannot exceed 100', 400);
  }

  const code = await generateUniqueCouponCode('COMEBACK');
  const now = new Date();
  const endDate = new Date(now.getTime() + validDays * 24 * 60 * 60 * 1000);

  const coupon = await adminRepository.createCoupon({
    code,
    discountType,
    discountValue,
    minPurchase,
    usageLimit: userIds.length,
    usedCount: 0,
    startDate: now,
    endDate,
    status: 'active',
    appliesTo: 'all',
    eligibleUserIds: userIds.map((id) => new Types.ObjectId(id)),
  });

  const discountLabel =
    discountType === 'percentage' ? `${discountValue}% off` : `$${discountValue.toFixed(2)} off`;
  const title = `We miss you! ${discountLabel} just for you`;
  const minPurchaseNote = minPurchase > 0 ? ` (minimum purchase $${minPurchase.toFixed(2)})` : '';
  const autoBody = `Use code ${code} at checkout for ${discountLabel} your next order${minPurchaseNote}. Valid until ${endDate.toLocaleDateString()}.`;
  const fullBody = message?.trim() ? `${message.trim()} ${autoBody}` : autoBody;

  await notifyChurnOffer(userIds, title, fullBody, { couponCode: code });

  return {
    coupon: {
      _id: coupon._id,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      usageLimit: coupon.usageLimit,
      endDate: coupon.endDate,
    },
    sent: userIds.length,
  };
};

export const updateUser = async (
  id: string,
  body: Partial<Pick<IUser, 'role' | 'status' | 'firstName' | 'lastName' | 'phone'>>,
) => {
  const { role, status, firstName, lastName, phone } = body;
  const update: Partial<IUser> = {};
  if (role !== undefined) update.role = role;
  if (status !== undefined) update.status = status;
  if (firstName !== undefined) update.firstName = firstName;
  if (lastName !== undefined) update.lastName = lastName;
  if (phone !== undefined) update.phone = phone;

  const user = await adminRepository.updateUserById(id, update);
  if (!user) throw new AppError('User not found', 404);
  return { user };
};

export const deleteUser = async (id: string) => {
  const user = await adminRepository.findUserByIdRaw(id);
  if (!user) throw new AppError('User not found', 404);
  await softDeleteUser(user, 'admin');
};

// Time-boxed, reversible restriction — deliberately separate from `status`
// (which stays a hard login block used for e.g. rejected seller
// applications). A suspended user can still log in and, if a seller, still
// fulfil orders already placed; only new product listing is blocked.
export const suspendUser = async (id: string, body: { durationDays?: number; reason?: string }) => {
  const { durationDays, reason } = body;
  if (!durationDays || durationDays <= 0) {
    throw new AppError('A valid suspension duration (in days) is required', 400);
  }

  const user = await adminRepository.findUserByIdRaw(id);
  if (!user) throw new AppError('User not found', 404);

  await applySuspension(user, durationDays, reason);
  return { user };
};

export const liftUserSuspension = async (id: string) => {
  const user = await adminRepository.findUserByIdRaw(id);
  if (!user) throw new AppError('User not found', 404);
  if (!user.suspension?.active) throw new AppError('This user is not currently suspended', 400);

  await liftSuspension(user);
  return { user };
};

export const suspendSellerDashboard = async (
  id: string,
  body: { reason?: string; reportId?: string },
) => {
  const user = await adminRepository.findUserByIdRaw(id);
  if (!user) throw new AppError('User not found', 404);
  if (user.role !== 'seller')
    throw new AppError('Only sellers can have their dashboard locked', 400);

  await applySellerSuspension(
    user,
    body.reason,
    body.reportId ? new Types.ObjectId(body.reportId) : undefined,
  );
  return { user };
};

export const liftSellerDashboardSuspension = async (id: string) => {
  const user = await adminRepository.findUserByIdRaw(id);
  if (!user) throw new AppError('User not found', 404);
  if (!user.sellerSuspension?.active)
    throw new AppError("This seller's dashboard is not currently locked", 400);

  await liftSellerSuspension(user);
  return { user };
};

// Accounts currently in their grace period — not yet purged, still
// recoverable. The one place that deliberately queries for isDeleted:true.
export const getPendingDeletions = async (query: PaginationQuery) => {
  const { pageNum, limitNum, skip } = paginate(query);
  const now = new Date();
  const filter: Record<string, unknown> = {
    $or: [{ isDeleted: true, purgeAt: { $gt: now } }, { 'sellerDeletion.active': true }],
  };

  const [users, total] = await Promise.all([
    adminRepository.findUsers(filter, skip, limitNum),
    adminRepository.countUsers(filter),
  ]);

  const mapped = users.map((u) => {
    const scope: 'account' | 'shop' = u.isDeleted ? 'account' : 'shop';
    return {
      _id: u._id,
      name: `${u.firstName} ${u.lastName}`,
      email: u.originalEmail || u.email,
      role: u.role,
      scope,
      shopName: u.shopProfile?.name ?? null,
      reason: scope === 'account' ? u.deletionReason || null : u.sellerDeletion?.reason || null,
      requestedAt: scope === 'account' ? u.deletedAt : u.sellerDeletion?.requestedAt,
      purgeAt: scope === 'account' ? u.purgeAt : u.sellerDeletion?.purgeAt,
      deletionInitiator: scope === 'account' ? u.deletionInitiator : 'self',
    };
  });

  return {
    users: mapped,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const recoverPendingDeletion = async (id: string) => {
  const user = await adminRepository.findUserByIdRaw(id);
  if (!user) throw new AppError('User not found', 404);
  if (!user.isDeleted && !user.sellerDeletion?.active) {
    throw new AppError('This account has no pending deletion to recover', 400);
  }

  await recoverDeletion(user);

  return { user: mapUserRow(user as unknown as LeanUserRow) };
};

export const getSellers = async (query: AdminListQuery) => {
  const { page = '1', limit = '20', search, status } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, unknown> = { role: 'seller', isDeleted: { $ne: true } };
  if (status === 'approved') filter.status = 'active';
  else if (status === 'pending') filter.status = 'inactive';
  else if (status === 'rejected') filter.status = 'suspended';
  if (search) {
    filter.$or = [
      { firstName: { $regex: escapeRegex(search), $options: 'i' } },
      { lastName: { $regex: escapeRegex(search), $options: 'i' } },
      { email: { $regex: escapeRegex(search), $options: 'i' } },
    ];
  }

  const [sellers, total] = await Promise.all([
    adminRepository.findUsers(filter, skip, limitNum),
    adminRepository.countUsers(filter),
  ]);

  const sellerIds = sellers.map((s) => s._id as Types.ObjectId);
  const [productCounts, orderCounts] = await Promise.all([
    adminRepository.aggregateProductCounts(sellerIds),
    adminRepository.aggregateOrderCounts(sellerIds),
  ]);

  const productMap = new Map(productCounts.map((p) => [p._id.toString(), p]));
  const orderMap = new Map(orderCounts.map((o) => [o._id.toString(), o]));

  const mapped = sellers.map((s) => {
    const sid = (s._id as Types.ObjectId).toString();
    return {
      _id: s._id,
      name: `${s.firstName} ${s.lastName}`,
      email: s.email,
      phone: s.phone || '',
      shopName: s.shopProfile?.name || `${s.firstName}'s Shop`,
      shopLocation: s.shopProfile?.location || null,
      status: s.status === 'active' ? 'approved' : s.status === 'inactive' ? 'pending' : 'rejected',
      joinDate: s.createdAt,
      totalProducts: productMap.get(sid)?.count || 0,
      totalRevenue: orderMap.get(sid)?.revenue || 0,
      totalOrders: orderMap.get(sid)?.count || 0,
      dashboardSuspension: s.sellerSuspension?.active
        ? { reason: s.sellerSuspension.reason ?? null, startedAt: s.sellerSuspension.startedAt }
        : null,
    };
  });

  return {
    sellers: mapped,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const updateSeller = async (id: string, body: { approvalStatus?: string }) => {
  const { approvalStatus } = body;
  const user = await adminRepository.findUserByIdRaw(id);
  if (!user) throw new AppError('Seller not found', 404);
  if (user.role !== 'seller') throw new AppError('User is not a seller', 400);

  if (approvalStatus === 'approved') user.status = 'active';
  else if (approvalStatus === 'rejected') user.status = 'suspended';
  else if (approvalStatus === 'pending') user.status = 'inactive';

  await user.save();

  if (approvalStatus === 'approved' || approvalStatus === 'rejected') {
    notifySellerApprovalStatus(user, approvalStatus);
  }

  return { user };
};

export const deleteSeller = async (id: string) => {
  const user = await adminRepository.findUserByIdRaw(id);
  if (!user) throw new AppError('Seller not found', 404);
  if (user.role !== 'seller') throw new AppError('User is not a seller', 400);
  await softDeleteUser(user, 'admin');
};

export const getAdminProducts = async (query: AdminListQuery) => {
  const { page = '1', limit = '20', search, status, category } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (category) filter.category = category;
  if (search) {
    filter.$or = [
      { name: { $regex: escapeRegex(search), $options: 'i' } },
      { sku: { $regex: escapeRegex(search), $options: 'i' } },
    ];
  }

  const [products, total] = await Promise.all([
    adminRepository.findProducts(filter, skip, limitNum),
    adminRepository.countProducts(filter),
  ]);

  const mapped = products.map((p) => {
    const seller = p.sellerId as unknown as Pick<IUser, 'firstName' | 'lastName'> | undefined;
    return {
      _id: p._id,
      name: p.name,
      seller: seller ? `${seller.firstName} ${seller.lastName}` : 'Unknown',
      category: p.category,
      description: p.description,
      sku: p.sku,
      price: p.price,
      stock: p.stock,
      status: p.status,
      images: p.images,
      sold: p.totalSold,
      revenue: p.totalRevenue,
      createdAt: p.createdAt,
    };
  });

  return {
    products: mapped,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

// Deliberately narrow: the only real caller (AdminProductsScreen's
// hide/unhide moderation action) only ever sends `status`, and admin has no
// legitimate reason to rewrite a product's price/seller/sales-attribution
// fields wholesale through what's meant to be a moderation toggle — those
// are seller-owned (via seller/products) or server-derived
// (totalSold/totalRevenue via incrementProductStats on real deliveries).
// Accepting `Partial<IProduct>` here would let a single API call reassign
// `sellerId` or falsify `totalRevenue`/`totalSold`, with no legitimate UI
// path ever needing to do that.
export const updateAdminProduct = async (id: string, body: { status?: string }) => {
  if (!body.status) throw new AppError('status is required', 400);
  const product = await adminRepository.updateProductById(id, {
    status: body.status as IProduct['status'],
  });
  if (!product) throw new AppError('Product not found', 404);
  return { product };
};

export const deleteAdminProduct = async (id: string) => {
  const product = await adminRepository.deleteProductById(id);
  if (!product) throw new AppError('Product not found', 404);
};

export const getAdminOrders = async (query: AdminListQuery) => {
  const { page = '1', limit = '20', search, status, paymentStatus } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (search) {
    filter.$or = [{ orderNumber: { $regex: escapeRegex(search), $options: 'i' } }];
  }

  const [orders, total] = await Promise.all([
    adminRepository.findOrders(filter, skip, limitNum),
    adminRepository.countOrders(filter),
  ]);

  return {
    orders,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const getAdminCategories = async (query: AdminListQuery) => {
  const { page = '1', limit = '50', search } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, unknown> = {};
  if (search) {
    filter.$or = [
      { name: { $regex: escapeRegex(search), $options: 'i' } },
      { slug: { $regex: escapeRegex(search), $options: 'i' } },
    ];
  }

  const [categories, total] = await Promise.all([
    adminRepository.findCategories(filter, skip, limitNum),
    adminRepository.countCategories(filter),
  ]);

  return {
    categories,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

interface CreateCategoryBody {
  name: string;
  slug: string;
  description?: string;
  isActive?: boolean;
  sortOrder?: number;
  parentId?: string;
}

export const createCategory = async (
  body: CreateCategoryBody,
  file: { buffer: Buffer; mimetype: string },
) => {
  const { name, slug, description, isActive, sortOrder, parentId } = body;
  if (!name || !slug) throw new AppError('Name and slug are required', 400);

  const existing = await adminRepository.findCategoryBySlug(slug);
  if (existing) throw new AppError('Category with this slug already exists', 400);

  const dataUri = await toImageDataUri(file);
  const result = await cloudinary.uploader.upload(dataUri, {
    resource_type: 'image',
    folder: 'smartmart/categories',
  });

  const category = await adminRepository.createCategory({
    name,
    slug,
    description: description || '',
    isActive: isActive ?? true,
    sortOrder: sortOrder ?? 0,
    image: result.secure_url,
    imagePublicId: result.public_id,
    parentId: parentId ? new Types.ObjectId(parentId) : undefined,
  });
  return { category };
};

export const updateCategory = async (
  id: string,
  body: Partial<ICategory>,
  file?: { buffer: Buffer; mimetype: string },
) => {
  const update: Partial<ICategory> = { ...body };

  if (file) {
    const existing = await adminRepository.findCategoryById(id);
    if (!existing) throw new AppError('Category not found', 404);

    // Validate + upload the replacement BEFORE destroying the old image —
    // if the new file turns out not to be a real image, the category keeps
    // its existing (working) image instead of being left with none.
    const dataUri = await toImageDataUri(file);
    const result = await cloudinary.uploader.upload(dataUri, {
      resource_type: 'image',
      folder: 'smartmart/categories',
    });

    if (existing.imagePublicId) {
      try {
        await cloudinary.uploader.destroy(existing.imagePublicId);
      } catch (err) {
        console.error('AdminService: Failed to delete old category image from Cloudinary', err);
      }
    }

    update.image = result.secure_url;
    update.imagePublicId = result.public_id;
  }

  const category = await adminRepository.updateCategoryById(id, update);
  if (!category) throw new AppError('Category not found', 404);
  return { category };
};

export const deleteCategory = async (id: string) => {
  const existing = await adminRepository.findCategoryById(id);
  if (!existing) throw new AppError('Category not found', 404);

  if (existing.imagePublicId) {
    try {
      await cloudinary.uploader.destroy(existing.imagePublicId);
    } catch (err) {
      console.error('AdminService: Failed to delete category image from Cloudinary', err);
    }
  }

  await adminRepository.deleteCategoryById(id);
};

export const getCoupons = async (query: AdminListQuery) => {
  const { page = '1', limit = '50', search, status } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (search) filter.code = { $regex: escapeRegex(search), $options: 'i' };

  const [coupons, total] = await Promise.all([
    adminRepository.findCoupons(filter, skip, limitNum),
    adminRepository.countCoupons(filter),
  ]);

  return {
    coupons,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

interface CreateCouponBody {
  code: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minPurchase?: number;
  maxDiscount?: number;
  usageLimit?: number;
  perUserLimit?: number;
  startDate?: Date | string;
  endDate?: Date | string;
  status?: CouponStatus;
  appliesTo?: ICoupon['appliesTo'];
  targetId?: string;
}

export const createCoupon = async (body: CreateCouponBody) => {
  const {
    code,
    discountType,
    discountValue,
    minPurchase,
    maxDiscount,
    usageLimit,
    perUserLimit,
    startDate,
    endDate,
    status,
    appliesTo,
    targetId,
  } = body;
  if (!code || !discountType || discountValue === undefined)
    throw new AppError('Code, discountType, and discountValue are required', 400);

  const existing = await adminRepository.findCouponByCode(code.toUpperCase());
  if (existing) throw new AppError('Coupon code already exists', 400);

  const coupon = await adminRepository.createCoupon({
    code: code.toUpperCase(),
    discountType,
    discountValue,
    minPurchase: minPurchase ?? 0,
    maxDiscount,
    usageLimit: usageLimit ?? 1000,
    perUserLimit: perUserLimit ?? 1,
    startDate: startDate ? new Date(startDate) : new Date(),
    endDate: endDate ? new Date(endDate) : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    status: status || 'active',
    appliesTo: appliesTo || 'all',
    targetId: targetId ? new Types.ObjectId(targetId) : undefined,
  });
  return { coupon };
};

export const updateCoupon = async (id: string, body: Partial<ICoupon>) => {
  // A PATCH-style update may send only one of startDate/endDate — the
  // validator's refine can't catch an invalid combination formed by
  // merging a single new field against the OTHER field's existing stored
  // value, so re-check here against the effective (new-or-existing) dates.
  if (body.startDate !== undefined || body.endDate !== undefined) {
    const existing = await adminRepository.findCouponById(id);
    if (!existing) throw new AppError('Coupon not found', 404);

    const effectiveStartDate = new Date(body.startDate ?? existing.startDate);
    const effectiveEndDate = new Date(body.endDate ?? existing.endDate);
    if (effectiveEndDate <= effectiveStartDate) {
      throw new AppError('End date must be after the start date', 400);
    }
  }

  const coupon = await adminRepository.updateCouponById(id, body);
  if (!coupon) throw new AppError('Coupon not found', 404);
  return { coupon };
};

export const deleteCoupon = async (id: string) => {
  const coupon = await adminRepository.deleteCouponById(id);
  if (!coupon) throw new AppError('Coupon not found', 404);
};

export const getBanners = async () => {
  const banners = await adminRepository.findBanners();
  return { banners };
};

export const createBanner = async (file: { buffer: Buffer; mimetype: string }) => {
  const dataUri = await toImageDataUri(file);
  const result = await cloudinary.uploader.upload(dataUri, {
    resource_type: 'image',
    folder: 'smartmart/banners',
  });

  const banner = await adminRepository.createBanner({
    imageUrl: result.secure_url,
    publicId: result.public_id,
  });
  return { banner };
};

export const deleteBanner = async (id: string) => {
  const banner = await adminRepository.findBannerById(id);
  if (!banner) throw new AppError('Banner not found', 404);

  try {
    await cloudinary.uploader.destroy(banner.publicId);
  } catch (err) {
    console.error('AdminService: Failed to delete banner image from Cloudinary', err);
  }

  await adminRepository.deleteBannerById(id);
};

export const sendBroadcastNotification = async (
  title: string,
  body: string,
  type: 'promotion' | 'system',
  audience: BroadcastAudience,
  navigateTo?: string,
): Promise<void> => {
  await notifyBroadcast(title, body, type, audience, navigateTo);
};

export const getRefundRequests = async (query: AdminListQuery) => {
  const { page = '1', limit = '20', status } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, unknown> = { refundStatus: { $ne: 'none' } };
  if (status === 'pending') filter.refundStatus = 'requested';
  else if (status === 'approved') filter.refundStatus = 'approved';
  else if (status === 'rejected') filter.refundStatus = 'rejected';
  else if (status === 'processed') filter.refundStatus = 'processed';

  const [orders, total] = await Promise.all([
    adminRepository.findOrders(filter, skip, limitNum),
    adminRepository.countOrders(filter),
  ]);

  const mapped = orders.map((o) => {
    const customer = o.userId as unknown as Pick<IUser, 'firstName' | 'lastName'> | undefined;
    return {
      _id: o._id,
      orderId: o.orderNumber || o._id,
      customerName: customer ? `${customer.firstName} ${customer.lastName}` : 'Unknown',
      category: o.refundCategory ?? null,
      categoryLabel: refundCategoryLabel(o.refundCategory),
      reason: o.refundReason || 'No details provided',
      amount: o.total,
      status: o.refundStatus === 'requested' ? 'pending' : o.refundStatus,
      createdAt: o.updatedAt,
    };
  });

  return {
    refunds: mapped,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const getCancelledOrders = async (query: AdminListQuery) => {
  const { page = '1', limit = '20' } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, unknown> = { status: 'cancelled' };

  const [orders, total] = await Promise.all([
    adminRepository.findOrders(filter, skip, limitNum),
    adminRepository.countOrders(filter),
  ]);

  const mapped = orders.map((o) => {
    const customer = o.userId as unknown as
      Pick<IUser, 'firstName' | 'lastName' | 'email'> | undefined;
    const seller = o.sellerId as unknown as Pick<IUser, 'firstName' | 'lastName'> | undefined;
    return {
      _id: o._id,
      orderId: o.orderNumber || o._id,
      customerName: customer ? `${customer.firstName} ${customer.lastName}` : 'Unknown',
      customerEmail: customer?.email || '',
      sellerName: seller ? `${seller.firstName} ${seller.lastName}` : 'Unknown',
      items: o.items.map((i) => ({ name: i.name, quantity: i.quantity, total: i.total })),
      amount: o.total,
      category: o.cancelCategory ?? null,
      categoryLabel: cancelCategoryLabel(o.cancelCategory),
      reason: o.cancelReason || 'No details provided',
      placedAt: o.createdAt,
      cancelledAt: o.updatedAt,
    };
  });

  return {
    orders: mapped,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const updateRefundRequest = async (id: string, body: { action?: string }) => {
  const { action } = body;
  if (!action || !['approve', 'reject'].includes(action))
    throw new AppError('Action must be "approve" or "reject"', 400);

  const existing = await adminRepository.findOrderByIdRaw(id);
  if (!existing) throw new AppError('Order not found', 404);

  const order = await adminRepository.claimRefundTransition(
    id,
    action === 'approve' ? 'approved' : 'rejected',
  );
  if (!order) throw new AppError('Refund is not pending', 400);

  if (action === 'approve') {
    order.paymentStatus = 'refunded';
    await reverseSaleForOrder(order);
  }
  order.notes = `${order.notes ? order.notes + '\n' : ''}Admin ${action === 'approve' ? 'approved' : 'rejected'} refund on ${new Date().toISOString()}`;
  await adminRepository.saveOrder(order);

  notifyRefundStatusChange(order, action === 'approve' ? 'Approved' : 'Rejected');

  return { order };
};

const ADMIN_SCOPE = {};

export const getDashboard = async () => {
  const now = new Date();
  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [
    allTime,
    thisMonth,
    lastMonth,
    totalUsers,
    usersLastMonth,
    totalSellers,
    sellersLastMonth,
    totalProducts,
    productsLastMonth,
    pendingRefunds,
  ] = await Promise.all([
    sumRevenueAndCount(ADMIN_SCOPE),
    sumRevenueAndCount(ADMIN_SCOPE, startOfThisMonth),
    sumRevenueAndCount(ADMIN_SCOPE, startOfLastMonth, startOfThisMonth),
    adminRepository.countUsers({ role: 'customer' }),
    adminRepository.countUsers({ role: 'customer', createdAt: { $lt: startOfThisMonth } }),
    adminRepository.countUsers({ role: 'seller' }),
    adminRepository.countUsers({ role: 'seller', createdAt: { $lt: startOfThisMonth } }),
    adminRepository.countProducts({}),
    adminRepository.countProducts({ createdAt: { $lt: startOfThisMonth } }),
    adminRepository.countPendingRefunds(),
  ]);

  return {
    totalRevenue: allTime.revenue,
    totalOrders: allTime.count,
    totalUsers,
    totalSellers,
    totalProducts,
    pendingRefunds,
    revenueTrend: trendPct(thisMonth.revenue, lastMonth.revenue),
    ordersTrend: trendPct(thisMonth.count, lastMonth.count),
    usersTrend: trendPct(totalUsers - usersLastMonth, usersLastMonth),
    sellersTrend: trendPct(totalSellers - sellersLastMonth, sellersLastMonth),
    productsTrend: trendPct(totalProducts - productsLastMonth, productsLastMonth),
  };
};

export const getAnalytics = async (query: AnalyticsPeriodQuery) => {
  const period = resolveAnalyticsPeriod(query);

  // Every figure here is scoped to [period.from, period.to) — switching the
  // period filter (Week/Month/Year/Custom) changes the whole screen, not
  // just the trend chart. "Total Users" means users active (placed an
  // order) within the period, mirroring how Revenue/Orders are period sums
  // rather than lifetime totals — reuses the same new+returning breakdown
  // already computed for the Customer Activity chart below.
  const [
    periodStats,
    revenueBucketsRaw,
    orderStatusRaw,
    categoryPerfRaw,
    topBottom,
    refundAnalytics,
    customerActivity,
  ] = await Promise.all([
    sumRevenueAndCount(ADMIN_SCOPE, period.from, period.to),
    getRevenueBuckets(ADMIN_SCOPE, period.from, period.to, period.bucketUnit),
    getOrderStatusDistribution(ADMIN_SCOPE, period.from, period.to),
    getCategoryPerformance(ADMIN_SCOPE, period.from, period.to),
    getTopBottomProducts(ADMIN_SCOPE, period.from, period.to, 5),
    getRefundAnalytics(ADMIN_SCOPE, period.from, period.to),
    getNewVsReturningCustomers(period.from, period.to),
  ]);

  const avgOrderValue = periodStats.count > 0 ? periodStats.revenue / periodStats.count : 0;
  const totalUsers = customerActivity.newCustomers + customerActivity.returningCustomers;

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
    totalRevenue: periodStats.revenue,
    totalOrders: periodStats.count,
    totalUsers,
    avgOrderValue,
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
    customerActivity,
  };
};

export const getWithdrawalRequests = async (query: AdminListQuery) => {
  const { page = '1', limit = '20', status } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, unknown> = {};
  if (status && status !== 'all') filter.status = status;

  const [withdrawalsRaw, total] = await Promise.all([
    adminRepository.findWithdrawals(filter, skip, limitNum),
    adminRepository.countWithdrawals(filter),
  ]);

  const mapped = withdrawalsRaw.map((w) => {
    const seller = w.sellerId as unknown as
      Pick<IUser, 'firstName' | 'lastName' | 'email'> | undefined;
    return {
      _id: w._id,
      sellerName: seller ? `${seller.firstName} ${seller.lastName}` : 'Unknown',
      sellerEmail: seller?.email || '',
      amount: w.amount,
      status: w.status,
      method: w.method,
      note: w.note,
      createdAt: w.createdAt,
      processedAt: w.processedAt,
    };
  });

  return {
    withdrawals: mapped,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const updateWithdrawalRequest = async (id: string, body: { action?: string }) => {
  const { action } = body;
  if (!action || !['approve', 'reject', 'mark-paid'].includes(action)) {
    throw new AppError('Action must be "approve", "reject", or "mark-paid"', 400);
  }

  const existing = await adminRepository.findWithdrawalByIdRaw(id);
  if (!existing) throw new AppError('Withdrawal not found', 404);

  let statusLabel: string;
  let fromStatus: 'pending' | 'approved';
  let toStatus: 'approved' | 'rejected' | 'paid';
  if (action === 'approve') {
    fromStatus = 'pending';
    toStatus = 'approved';
    statusLabel = 'approved';
  } else if (action === 'reject') {
    fromStatus = 'pending';
    toStatus = 'rejected';
    statusLabel = 'rejected';
  } else {
    fromStatus = 'approved';
    toStatus = 'paid';
    statusLabel = 'paid';
  }

  const withdrawal = await adminRepository.claimWithdrawalTransition(id, fromStatus, toStatus);
  if (!withdrawal) {
    throw new AppError(
      action === 'mark-paid'
        ? 'Withdrawal must be approved before it can be marked paid'
        : 'Withdrawal is not pending',
      400,
    );
  }

  notifyWithdrawalStatusChange(withdrawal, statusLabel);

  return { withdrawal };
};

export const getReports = async (
  query: AdminListQuery,
): Promise<{
  reports: Array<Record<string, unknown> & { sellerOpenReportCount: number }>;
  pagination: { page: number; limit: number; total: number; pages: number };
}> => {
  const {
    page = '1',
    limit = '20',
    status,
    category,
  } = query as AdminListQuery & { category?: string };
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (category) filter.category = category;

  const [reports, total]: [Array<Record<string, unknown>>, number] = await Promise.all([
    reportRepository.findReportsForAdmin(filter, skip, limitNum),
    reportRepository.countReportsForAdmin(filter),
  ]);

  // Attach each report's seller's current open-report count so admin can
  // spot a pattern (20+/50+ — the warning/suspend-consideration thresholds
  // the Admin Reports UI acts on) directly from the list, not just per-report.
  const extractSellerId = (r: Record<string, unknown>): string => {
    const raw = r.sellerId as { _id?: { toString(): string }; toString(): string };
    return (raw?._id ?? raw).toString();
  };

  const sellerIds = [...new Set(reports.map(extractSellerId))];
  const counts = await Promise.all(
    sellerIds.map((id) => reportRepository.countOpenReportsForSeller(id)),
  );
  const countMap = new Map(sellerIds.map((id, i) => [id, counts[i]]));

  const mapped = reports.map((r) => ({
    ...r,
    sellerOpenReportCount: countMap.get(extractSellerId(r)) ?? 0,
  }));

  return {
    reports: mapped,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const replyToReportAsAdmin = async (id: string, text: string) => {
  const report = await reportRepository.findReportById(id);
  if (!report) throw new AppError('Report not found', 404);

  const updated = await reportRepository.addMessage(id, 'admin', text);
  await notifyReportReply(updated!, 'admin');

  return { report: updated };
};

export const resolveReport = async (id: string) => {
  const updated = await reportRepository.updateStatus(id, 'resolved');
  if (!updated) throw new AppError('Report not found', 404);
  return { report: updated };
};

// Distinct from resolveReport: this is for reports Admin determines are
// invalid/unfounded rather than legitimate-but-handled. The reason is
// required (shown to the reporter) and the reporter's honor score takes a
// hit, since a pattern of unfounded reports is itself a trust signal.
export const rejectReport = async (id: string, reason: string) => {
  if (!reason?.trim()) throw new AppError('A rejection reason is required', 400);

  const report = await reportRepository.findReportById(id);
  if (!report) throw new AppError('Report not found', 404);
  if (report.status !== 'open') {
    throw new AppError(`Cannot reject a report that is already "${report.status}"`, 400);
  }

  const updated = await reportRepository.rejectReport(id, reason.trim());
  if (!updated) throw new AppError('Report not found', 404);

  await notifyReportRejected(updated, reason.trim());
  // Awaited (not fire-and-forget) — honor score is core state the reporter
  // can immediately go check, not a best-effort side channel. Returning
  // before this landed is what made a fast subsequent fetch see the
  // pre-penalty score, looking like it needed a logout/login to update.
  try {
    await penalizeRejectedReport(updated.reporterId.toString(), id);
  } catch (err) {
    console.error('Failed to apply honor-score penalty for rejected report:', err);
  }

  return { report: updated };
};

// Open-report counts per category, for the admin Reports "sections" menu.
export const getReportCategorySummary = async () => {
  const ALL_CATEGORIES: ReportCategory[] = [
    'misleading_listing',
    'counterfeit',
    'abusive_content',
    'product_quality',
    'other',
  ];
  const counts = await reportRepository.countOpenReportsByCategory();
  const countMap = new Map(counts.map((c) => [c._id, c.count]));

  return {
    categories: ALL_CATEGORIES.map((category) => ({
      category,
      openCount: countMap.get(category) ?? 0,
    })),
  };
};

// Admin-triggered warning to a seller who's built up a pattern of open
// reports — surfaces exactly how many, of what kind, and against which
// products, rather than a vague notice.
export const sendSellerStrike = async (sellerId: string) => {
  const reports = await reportRepository.findOpenReportsForSeller(sellerId);
  if (reports.length === 0) {
    throw new AppError('This seller has no open reports', 400);
  }

  const byCategory: Partial<Record<ReportCategory, number>> = {};
  const productNames = new Set<string>();
  for (const report of reports) {
    byCategory[report.category] = (byCategory[report.category] ?? 0) + 1;
    const product = report.productId as unknown as { name?: string } | null;
    if (product?.name) productNames.add(product.name);
  }

  await notifySellerStrikeWarning(sellerId, {
    total: reports.length,
    byCategory,
    productNames: [...productNames],
  });

  return { total: reports.length };
};

// Pending seller applications — customers awaiting review, not yet role:'seller'.
export const getSellerApplications = async (query: PaginationQuery) => {
  const { pageNum, limitNum, skip } = paginate(query);
  const filter = { 'sellerApplication.status': 'pending' };

  const [users, total] = await Promise.all([
    adminRepository.findUsers(filter, skip, limitNum),
    adminRepository.countUsers(filter),
  ]);

  const applications = users.map((u) => ({
    _id: u._id,
    name: `${u.firstName} ${u.lastName}`,
    email: u.email,
    application: u.sellerApplication,
  }));

  return {
    applications,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const approveSellerApplication = async (id: string) => {
  const existing = await adminRepository.findUserByIdRaw(id);
  if (!existing) throw new AppError('User not found', 404);

  const user = await adminRepository.claimSellerApplicationTransition(id, 'approved');
  if (!user) {
    throw new AppError('This user has no pending seller application', 400);
  }

  const app = user.sellerApplication!;
  user.role = 'seller';
  user.shopProfile = {
    name: app.shopName,
    description: app.description,
    location: app.location,
    phone: app.phone,
  };
  await user.save();

  await notifySellerApplicationApproved(user);
  await sendSellerApplicationApprovedEmail(user);

  return { user };
};

export const rejectSellerApplication = async (id: string, reason?: string) => {
  if (!reason?.trim()) {
    throw new AppError('A rejection reason is required', 400);
  }

  const existing = await adminRepository.findUserByIdRaw(id);
  if (!existing) throw new AppError('User not found', 404);

  const user = await adminRepository.claimSellerApplicationTransition(
    id,
    'rejected',
    reason.trim(),
  );
  if (!user) {
    throw new AppError('This user has no pending seller application', 400);
  }

  await notifySellerApplicationRejected(user, reason.trim());
  await sendSellerApplicationRejectedEmail(user, reason.trim());

  return { user };
};
