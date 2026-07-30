import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middlewares/authenticate';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { updateOrderStatus as updateOrderStatusHelper } from '../controllers/orderController';
import { AppError } from '../middlewares/errorHandler';
import { escapeRegex } from '../utils/escape';
import {
  notifyOrderShipped,
  notifyOrderDelivered,
  notifyOrderCancelled,
} from '../services/notificationService';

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

export const getMyProducts = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const { page = '1', limit = '20', search, status } = req.query;

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const filter: Record<string, any> = { sellerId: req.user.userId };

    if (status) {
      filter.status = status as string;
    }

    if (search) {
      const safe = escapeRegex(search as string);
      filter.$or = [
        { name: { $regex: safe, $options: 'i' } },
        { sku: { $regex: safe, $options: 'i' } },
      ];
    }

    const [products, total] = await Promise.all([
      Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
      Product.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        products,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const createProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const {
      name,
      description,
      brand,
      category,
      price,
      compareAtPrice,
      stock,
      images,
      isFeatured,
      tags,
      status,
    } = req.body;

    if (!name || !category || price === undefined) {
      throw new AppError('Name, category, and price are required', 400);
    }

    let slug = generateSlug(name);
    const existingSlug = await Product.findOne({ slug });
    if (existingSlug) {
      slug = `${slug}-${Date.now()}`;
    }

    const sku = generateSku(name, req.user.userId);

    const product = await Product.create({
      name,
      slug,
      description: description || '',
      brand: brand || '',
      category,
      price,
      compareAtPrice,
      stock: stock ?? 0,
      images: images || [],
      sellerId: req.user.userId,
      sku,
      status: status || 'active',
      isFeatured: isFeatured || false,
      tags: tags || [],
    });

    res.status(201).json({ success: true, data: { product } });
  } catch (error) {
    next(error);
  }
};

export const updateProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const product = await Product.findById(req.params.id);

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    if (product.sellerId.toString() !== req.user.userId) {
      throw new AppError('Unauthorized to update this product', 403);
    }

    const {
      name,
      description,
      brand,
      category,
      price,
      compareAtPrice,
      stock,
      images,
      isFeatured,
      tags,
      status,
    } = req.body;

    if (name !== undefined) {
      product.name = name;
      let slug = generateSlug(name);
      const existingSlug = await Product.findOne({ slug, _id: { $ne: product._id } });
      if (existingSlug) {
        slug = `${slug}-${Date.now()}`;
      }
      product.slug = slug;
    }
    if (description !== undefined) product.description = description;
    if (brand !== undefined) product.brand = brand;
    if (category !== undefined) product.category = category;
    if (price !== undefined) product.price = price;
    if (compareAtPrice !== undefined) product.compareAtPrice = compareAtPrice;
    if (stock !== undefined) product.stock = stock;
    if (images !== undefined) product.images = images;
    if (isFeatured !== undefined) product.isFeatured = isFeatured;
    if (tags !== undefined) product.tags = tags;
    if (status !== undefined) product.status = status;

    await product.save();

    res.json({ success: true, data: { product } });
  } catch (error) {
    next(error);
  }
};

export const deleteProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const product = await Product.findById(req.params.id);

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    if (product.sellerId.toString() !== req.user.userId) {
      throw new AppError('Unauthorized to delete this product', 403);
    }

    await product.deleteOne();

    res.json({ success: true, message: 'Product deleted' });
  } catch (error) {
    next(error);
  }
};

export const getSellerOrders = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const { page = '1', limit = '20', search, status } = req.query;

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const filter: Record<string, any> = { sellerId: req.user.userId };

    if (status) {
      filter.status = status as string;
    }

    if (search) {
      filter.$or = [
        { orderNumber: { $regex: escapeRegex(search as string), $options: 'i' } },
      ];
    }

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('userId', 'firstName lastName email')
        .lean(),
      Order.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        orders,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getSellerOrderById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const order = await Order.findById(req.params.id)
      .populate('userId', 'firstName lastName email')
      .lean() as any;

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    if (order.sellerId.toString() !== req.user.userId) {
      throw new AppError('Unauthorized', 403);
    }

    res.json({ success: true, data: { order } });
  } catch (error) {
    next(error);
  }
};

export const updateOrderStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const { status } = req.body;
    const validStatuses = ['placed', 'packed', 'shipped', 'delivered', 'cancelled'];

    if (!status || !validStatuses.includes(status)) {
      throw new AppError(`Invalid status. Valid values: ${validStatuses.join(', ')}`, 400);
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    if (order.sellerId.toString() !== req.user.userId) {
      throw new AppError('Unauthorized to update this order', 403);
    }

    await updateOrderStatusHelper(req.params.id, status);

    const updated = await Order.findById(req.params.id);
    if (updated) {
      if (status === 'shipped') notifyOrderShipped(updated);
      else if (status === 'delivered') notifyOrderDelivered(updated);
      else if (status === 'cancelled') notifyOrderCancelled(updated);
    }
    res.json({ success: true, data: { order: updated } });
  } catch (error) {
    next(error);
  }
};

export const getSellerEarnings = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const { page = '1', limit = '20', status: earningFilter } = req.query;

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const filter: Record<string, any> = { sellerId: req.user.userId, status: { $ne: 'cancelled' } };

    const allOrders = await Order.find(filter).sort({ createdAt: -1 }).lean();

    const earnings = allOrders.map((order) => ({
      _id: order._id,
      date: order.createdAt,
      orderNumber: order.orderNumber,
      amount: order.total,
      earningStatus: order.status === 'delivered' ? 'paid' : 'pending',
      paymentStatus: order.paymentStatus,
    }));

    let filtered = earnings;
    if (earningFilter === 'paid') {
      filtered = earnings.filter((e) => e.earningStatus === 'paid');
    } else if (earningFilter === 'pending') {
      filtered = earnings.filter((e) => e.earningStatus === 'pending');
    } else if (earningFilter === 'withdrawn') {
      filtered = [];
    }

    const totalPaid = earnings
      .filter((e) => e.earningStatus === 'paid')
      .reduce((sum, e) => sum + e.amount, 0);
    const totalPending = earnings
      .filter((e) => e.earningStatus === 'pending')
      .reduce((sum, e) => sum + e.amount, 0);
    const totalWithdrawn = 0;

    const paginated = filtered.slice(skip, skip + limitNum);

    res.json({
      success: true,
      data: {
        earnings: paginated,
        summary: {
          totalPaid,
          totalPending,
          totalWithdrawn,
          availableBalance: totalPaid,
        },
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: filtered.length,
          pages: Math.ceil(filtered.length / limitNum),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};
