import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middlewares/authenticate';
import { User } from '../models/User';
import { Product } from '../models/Product';
import { Order } from '../models/Order';
import { Category } from '../models/Category';
import { Coupon } from '../models/Coupon';
import { AppError } from '../middlewares/errorHandler';
import { restoreStockForOrder } from '../utils/orderStatus';
import { notifyRefundStatusChange } from '../services/notificationService';
import { escapeRegex } from '../utils/escape';

const paginate = (query: Record<string, any>) => {
  const pageNum = Math.max(1, parseInt(query.page as string, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(query.limit as string, 10) || 20));
  const skip = (pageNum - 1) * limitNum;
  return { pageNum, limitNum, skip };
};

export const getUsers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { page = '1', limit = '20', search, role, status } = req.query;
    const { pageNum, limitNum, skip } = paginate({ page, limit });

    const filter: Record<string, any> = {};
    if (role) filter.role = role as string;
    if (status) filter.status = status as string;
    if (search) {
      filter.$or = [
        { firstName: { $regex: escapeRegex(search as string), $options: 'i' } },
        { lastName: { $regex: escapeRegex(search as string), $options: 'i' } },
        { email: { $regex: escapeRegex(search as string), $options: 'i' } },
      ];
    }

    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
      User.countDocuments(filter),
    ]);

    const mapped = users.map((u) => ({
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

    res.json({ success: true, data: { users: mapped, pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) } } });
  } catch (error) { next(error); }
};

export const getUserById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await User.findById(req.params.id).lean();
    if (!user) throw new AppError('User not found', 404);
    res.json({ success: true, data: { user } });
  } catch (error) { next(error); }
};

export const updateUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { role, status, firstName, lastName, phone } = req.body;
    const update: Record<string, any> = {};
    if (role !== undefined) update.role = role;
    if (status !== undefined) update.status = status;
    if (firstName !== undefined) update.firstName = firstName;
    if (lastName !== undefined) update.lastName = lastName;
    if (phone !== undefined) update.phone = phone;

    const user = await User.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true });
    if (!user) throw new AppError('User not found', 404);
    res.json({ success: true, data: { user } });
  } catch (error) { next(error); }
};

export const deleteUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) throw new AppError('User not found', 404);
    res.json({ success: true, message: 'User deleted' });
  } catch (error) { next(error); }
};

export const getSellers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { page = '1', limit = '20', search, status } = req.query;
    const { pageNum, limitNum, skip } = paginate({ page, limit });

    const filter: Record<string, any> = { role: 'seller' };
    if (status === 'approved') filter.status = 'active';
    else if (status === 'pending') filter.status = 'inactive';
    else if (status === 'rejected') filter.status = 'suspended';
    if (search) {
      filter.$or = [
        { firstName: { $regex: escapeRegex(search as string), $options: 'i' } },
        { lastName: { $regex: escapeRegex(search as string), $options: 'i' } },
        { email: { $regex: escapeRegex(search as string), $options: 'i' } },
      ];
    }

    const [sellers, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
      User.countDocuments(filter),
    ]);

    const sellerIds = sellers.map((s) => s._id);
    const [productCounts, orderCounts] = await Promise.all([
      Product.aggregate([
        { $match: { sellerId: { $in: sellerIds } } },
        { $group: { _id: '$sellerId', count: { $sum: 1 }, revenue: { $sum: '$totalRevenue' } } },
      ]),
      Order.aggregate([
        { $match: { sellerId: { $in: sellerIds } } },
        { $group: { _id: '$sellerId', count: { $sum: 1 }, revenue: { $sum: '$total' } } },
      ]),
    ]);

    const productMap = new Map(productCounts.map((p) => [p._id.toString(), p]));
    const orderMap = new Map(orderCounts.map((o) => [o._id.toString(), o]));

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

    res.json({ success: true, data: { sellers: mapped, pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) } } });
  } catch (error) { next(error); }
};

export const updateSeller = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { approvalStatus } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError('Seller not found', 404);
    if (user.role !== 'seller') throw new AppError('User is not a seller', 400);

    if (approvalStatus === 'approved') user.status = 'active';
    else if (approvalStatus === 'rejected') user.status = 'suspended';
    else if (approvalStatus === 'pending') user.status = 'inactive';

    await user.save();
    res.json({ success: true, data: { user } });
  } catch (error) { next(error); }
};

export const deleteSeller = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError('Seller not found', 404);
    if (user.role !== 'seller') throw new AppError('User is not a seller', 400);
    await user.deleteOne();
    res.json({ success: true, message: 'Seller deleted' });
  } catch (error) { next(error); }
};

export const getAdminProducts = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { page = '1', limit = '20', search, status, category } = req.query;
    const { pageNum, limitNum, skip } = paginate({ page, limit });

    const filter: Record<string, any> = {};
    if (status) filter.status = status as string;
    if (category) filter.category = category as string;
    if (search) {
      filter.$or = [
        { name: { $regex: escapeRegex(search as string), $options: 'i' } },
        { sku: { $regex: escapeRegex(search as string), $options: 'i' } },
      ];
    }

    const [products, total] = await Promise.all([
      Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).populate('sellerId', 'firstName lastName email').lean(),
      Product.countDocuments(filter),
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

    res.json({ success: true, data: { products: mapped, pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) } } });
  } catch (error) { next(error); }
};

export const updateAdminProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
    if (!product) throw new AppError('Product not found', 404);
    res.json({ success: true, data: { product } });
  } catch (error) { next(error); }
};

export const deleteAdminProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) throw new AppError('Product not found', 404);
    res.json({ success: true, message: 'Product deleted' });
  } catch (error) { next(error); }
};

export const getAdminOrders = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { page = '1', limit = '20', search, status, paymentStatus } = req.query;
    const { pageNum, limitNum, skip } = paginate({ page, limit });

    const filter: Record<string, any> = {};
    if (status) filter.status = status as string;
    if (paymentStatus) filter.paymentStatus = paymentStatus as string;
    if (search) {
      filter.$or = [
        { orderNumber: { $regex: escapeRegex(search as string), $options: 'i' } },
      ];
    }

    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).populate('userId', 'firstName lastName email').populate('sellerId', 'firstName lastName').lean(),
      Order.countDocuments(filter),
    ]);

    res.json({ success: true, data: { orders, pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) } } });
  } catch (error) { next(error); }
};

export const updateAdminOrder = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const order = await Order.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
    if (!order) throw new AppError('Order not found', 404);
    res.json({ success: true, data: { order } });
  } catch (error) { next(error); }
};

export const getCategories = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { page = '1', limit = '50', search } = req.query;
    const { pageNum, limitNum, skip } = paginate({ page, limit });

    const filter: Record<string, any> = {};
    if (search) {
      filter.$or = [
        { name: { $regex: escapeRegex(search as string), $options: 'i' } },
        { slug: { $regex: escapeRegex(search as string), $options: 'i' } },
      ];
    }

    const [categories, total] = await Promise.all([
      Category.find(filter).sort({ sortOrder: 1 }).skip(skip).limit(limitNum).lean(),
      Category.countDocuments(filter),
    ]);

    res.json({ success: true, data: { categories, pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) } } });
  } catch (error) { next(error); }
};

export const createCategory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { name, slug, description, isActive, sortOrder, image, parentId } = req.body;
    if (!name || !slug) throw new AppError('Name and slug are required', 400);

    const existing = await Category.findOne({ slug });
    if (existing) throw new AppError('Category with this slug already exists', 400);

    const category = await Category.create({ name, slug, description: description || '', isActive: isActive ?? true, sortOrder: sortOrder ?? 0, image, parentId });
    res.status(201).json({ success: true, data: { category } });
  } catch (error) { next(error); }
};

export const updateCategory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const category = await Category.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
    if (!category) throw new AppError('Category not found', 404);
    res.json({ success: true, data: { category } });
  } catch (error) { next(error); }
};

export const deleteCategory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) throw new AppError('Category not found', 404);
    res.json({ success: true, message: 'Category deleted' });
  } catch (error) { next(error); }
};

export const getCoupons = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { page = '1', limit = '50', search, status } = req.query;
    const { pageNum, limitNum, skip } = paginate({ page, limit });

    const filter: Record<string, any> = {};
    if (status) filter.status = status as string;
    if (search) filter.code = { $regex: escapeRegex(search as string), $options: 'i' };

    const [coupons, total] = await Promise.all([
      Coupon.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
      Coupon.countDocuments(filter),
    ]);

    res.json({ success: true, data: { coupons, pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) } } });
  } catch (error) { next(error); }
};

export const createCoupon = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { code, discountType, discountValue, minPurchase, maxDiscount, usageLimit, startDate, endDate, status, appliesTo, targetId } = req.body;
    if (!code || !discountType || discountValue === undefined) throw new AppError('Code, discountType, and discountValue are required', 400);

    const existing = await Coupon.findOne({ code: code.toUpperCase() });
    if (existing) throw new AppError('Coupon code already exists', 400);

    const coupon = await Coupon.create({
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
    });
    res.status(201).json({ success: true, data: { coupon } });
  } catch (error) { next(error); }
};

export const updateCoupon = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const coupon = await Coupon.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
    if (!coupon) throw new AppError('Coupon not found', 404);
    res.json({ success: true, data: { coupon } });
  } catch (error) { next(error); }
};

export const deleteCoupon = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const coupon = await Coupon.findByIdAndDelete(req.params.id);
    if (!coupon) throw new AppError('Coupon not found', 404);
    res.json({ success: true, message: 'Coupon deleted' });
  } catch (error) { next(error); }
};

export const getRefundRequests = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { page = '1', limit = '20', status } = req.query;
    const { pageNum, limitNum, skip } = paginate({ page, limit });

    const filter: Record<string, any> = { refundStatus: { $ne: 'none' } };
    if (status === 'pending') filter.refundStatus = 'requested';
    else if (status === 'approved') filter.refundStatus = 'approved';
    else if (status === 'rejected') filter.refundStatus = 'rejected';
    else if (status === 'processed') filter.refundStatus = 'processed';

    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limitNum).populate('userId', 'firstName lastName email').lean(),
      Order.countDocuments(filter),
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

    res.json({ success: true, data: { refunds: mapped, pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) } } });
  } catch (error) { next(error); }
};

export const updateRefundRequest = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { action } = req.body;
    if (!action || !['approve', 'reject'].includes(action)) throw new AppError('Action must be "approve" or "reject"', 400);

    const order = await Order.findById(req.params.id);
    if (!order) throw new AppError('Order not found', 404);
    if (order.refundStatus !== 'requested') throw new AppError('Refund is not pending', 400);

    order.refundStatus = action === 'approve' ? 'approved' : 'rejected';
    if (action === 'approve') {
      order.paymentStatus = 'refunded';
      await restoreStockForOrder(order);
    }
    order.notes = `${order.notes ? order.notes + '\n' : ''}Admin ${action === 'approve' ? 'approved' : 'rejected'} refund on ${new Date().toISOString()}`;
    await order.save();

    notifyRefundStatusChange(order, action === 'approve' ? 'Approved' : 'Rejected');

    res.json({ success: true, data: { order } });
  } catch (error) { next(error); }
};
