import { AppError } from '../../../errors';
import { escapeRegex } from '../../../utils/escape';
import { restoreStockForOrder } from '../../../utils/orderStatus';
import { notifyRefundStatusChange } from '../../../services/notificationService';
import * as adminRepository from '../repositories/adminRepository';

const paginate = (query: Record<string, any>) => {
  const pageNum = Math.max(1, parseInt(query.page as string, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(query.limit as string, 10) || 20));
  const skip = (pageNum - 1) * limitNum;
  return { pageNum, limitNum, skip };
};

export const getUsers = async (query: any) => {
  const { page = '1', limit = '20', search, role, status } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, any> = {};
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

  const mapped = users.map((u: any) => ({
    _id: u._id,
    name: `${u.firstName} ${u.lastName}`,
    email: u.email,
    phone: u.phone || '',
    role: u.role,
    status: u.status,
    joinDate: u.createdAt,
    lastLogin: u.lastLoginAt || u.createdAt,
    totalOrders: 0,
    totalSpent: 0,
    isEmailVerified: u.isEmailVerified,
  }));

  return {
    users: mapped,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const getUserById = async (id: string) => {
  const user = await adminRepository.findUserById(id);
  if (!user) throw new AppError('User not found', 404);
  return { user };
};

export const updateUser = async (id: string, body: any) => {
  const { role, status, firstName, lastName, phone } = body;
  const update: Record<string, any> = {};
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
  const user = await adminRepository.deleteUserById(id);
  if (!user) throw new AppError('User not found', 404);
};

export const getSellers = async (query: any) => {
  const { page = '1', limit = '20', search, status } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, any> = { role: 'seller' };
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

  const sellerIds = sellers.map((s: any) => s._id);
  const [productCounts, orderCounts] = await Promise.all([
    adminRepository.aggregateProductCounts(sellerIds),
    adminRepository.aggregateOrderCounts(sellerIds),
  ]);

  const productMap = new Map(productCounts.map((p: any) => [p._id.toString(), p]));
  const orderMap = new Map(orderCounts.map((o: any) => [o._id.toString(), o]));

  const mapped = sellers.map((s: any) => {
    const sid = s._id.toString();
    return {
      _id: s._id,
      name: `${s.firstName} ${s.lastName}`,
      email: s.email,
      phone: s.phone || '',
      shopName: `${s.firstName}'s Shop`,
      status: s.status === 'active' ? 'approved' : s.status === 'inactive' ? 'pending' : 'rejected',
      joinDate: s.createdAt,
      totalProducts: productMap.get(sid)?.count || 0,
      totalRevenue: orderMap.get(sid)?.revenue || 0,
      totalOrders: orderMap.get(sid)?.count || 0,
    };
  });

  return {
    sellers: mapped,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const updateSeller = async (id: string, body: any) => {
  const { approvalStatus } = body;
  const user = await adminRepository.findUserByIdRaw(id);
  if (!user) throw new AppError('Seller not found', 404);
  if (user.role !== 'seller') throw new AppError('User is not a seller', 400);

  if (approvalStatus === 'approved') user.status = 'active';
  else if (approvalStatus === 'rejected') user.status = 'suspended';
  else if (approvalStatus === 'pending') user.status = 'inactive';

  await user.save();
  return { user };
};

export const deleteSeller = async (id: string) => {
  const user = await adminRepository.findUserByIdRaw(id);
  if (!user) throw new AppError('Seller not found', 404);
  if (user.role !== 'seller') throw new AppError('User is not a seller', 400);
  await adminRepository.deleteUserDoc(user);
};

export const getAdminProducts = async (query: any) => {
  const { page = '1', limit = '20', search, status, category } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, any> = {};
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

  const mapped = products.map((p: any) => ({
    _id: p._id,
    name: p.name,
    seller: p.sellerId ? `${p.sellerId.firstName} ${p.sellerId.lastName}` : 'Unknown',
    category: p.category,
    price: p.price,
    stock: p.stock,
    status: p.status,
    images: p.images,
    sold: p.totalSold,
    revenue: p.totalRevenue,
    createdAt: p.createdAt,
  }));

  return {
    products: mapped,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const updateAdminProduct = async (id: string, body: any) => {
  const product = await adminRepository.updateProductById(id, body);
  if (!product) throw new AppError('Product not found', 404);
  return { product };
};

export const deleteAdminProduct = async (id: string) => {
  const product = await adminRepository.deleteProductById(id);
  if (!product) throw new AppError('Product not found', 404);
};

export const getAdminOrders = async (query: any) => {
  const { page = '1', limit = '20', search, status, paymentStatus } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, any> = {};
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

export const updateAdminOrder = async (id: string, body: any) => {
  const order = await adminRepository.updateOrderById(id, body);
  if (!order) throw new AppError('Order not found', 404);
  return { order };
};

export const getAdminCategories = async (query: any) => {
  const { page = '1', limit = '50', search } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, any> = {};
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

export const createCategory = async (body: any) => {
  const { name, slug, description, isActive, sortOrder, image, parentId } = body;
  if (!name || !slug) throw new AppError('Name and slug are required', 400);

  const existing = await adminRepository.findCategoryBySlug(slug);
  if (existing) throw new AppError('Category with this slug already exists', 400);

  const category = await adminRepository.createCategory({
    name,
    slug,
    description: description || '',
    isActive: isActive ?? true,
    sortOrder: sortOrder ?? 0,
    image,
    parentId,
  } as any);
  return { category };
};

export const updateCategory = async (id: string, body: any) => {
  const category = await adminRepository.updateCategoryById(id, body);
  if (!category) throw new AppError('Category not found', 404);
  return { category };
};

export const deleteCategory = async (id: string) => {
  const category = await adminRepository.deleteCategoryById(id);
  if (!category) throw new AppError('Category not found', 404);
};

export const getCoupons = async (query: any) => {
  const { page = '1', limit = '50', search, status } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, any> = {};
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

export const createCoupon = async (body: any) => {
  const {
    code,
    discountType,
    discountValue,
    minPurchase,
    maxDiscount,
    usageLimit,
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
    startDate: startDate || new Date(),
    endDate: endDate || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    status: status || 'active',
    appliesTo: appliesTo || 'all',
    targetId,
  } as any);
  return { coupon };
};

export const updateCoupon = async (id: string, body: any) => {
  const coupon = await adminRepository.updateCouponById(id, body);
  if (!coupon) throw new AppError('Coupon not found', 404);
  return { coupon };
};

export const deleteCoupon = async (id: string) => {
  const coupon = await adminRepository.deleteCouponById(id);
  if (!coupon) throw new AppError('Coupon not found', 404);
};

export const getRefundRequests = async (query: any) => {
  const { page = '1', limit = '20', status } = query;
  const { pageNum, limitNum, skip } = paginate({ page, limit });

  const filter: Record<string, any> = { refundStatus: { $ne: 'none' } };
  if (status === 'pending') filter.refundStatus = 'requested';
  else if (status === 'approved') filter.refundStatus = 'approved';
  else if (status === 'rejected') filter.refundStatus = 'rejected';
  else if (status === 'processed') filter.refundStatus = 'processed';

  const [orders, total] = await Promise.all([
    adminRepository.findOrders(filter, skip, limitNum),
    adminRepository.countOrders(filter),
  ]);

  const mapped = orders.map((o: any) => ({
    _id: o._id,
    orderId: o.orderNumber || o._id,
    customerName: o.userId ? `${o.userId.firstName} ${o.userId.lastName}` : 'Unknown',
    reason: o.notes || 'No reason provided',
    amount: o.total,
    status: o.refundStatus === 'requested' ? 'pending' : o.refundStatus,
    createdAt: o.updatedAt,
  }));

  return {
    refunds: mapped,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const updateRefundRequest = async (id: string, body: any) => {
  const { action } = body;
  if (!action || !['approve', 'reject'].includes(action))
    throw new AppError('Action must be "approve" or "reject"', 400);

  const order = await adminRepository.findOrderByIdRaw(id);
  if (!order) throw new AppError('Order not found', 404);
  if (order.refundStatus !== 'requested') throw new AppError('Refund is not pending', 400);

  order.refundStatus = action === 'approve' ? 'approved' : 'rejected';
  if (action === 'approve') {
    (order as any).paymentStatus = 'refunded';
    await restoreStockForOrder(order);
  }
  (order as any).notes =
    `${order.notes ? order.notes + '\n' : ''}Admin ${action === 'approve' ? 'approved' : 'rejected'} refund on ${new Date().toISOString()}`;
  await adminRepository.saveOrder(order);

  notifyRefundStatusChange(order, action === 'approve' ? 'Approved' : 'Rejected');

  return { order };
};
