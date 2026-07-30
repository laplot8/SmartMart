import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middlewares/authenticate';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { Cart } from '../models/Cart';
import { AppError } from '../middlewares/errorHandler';
import { validateTransition, restoreStockForOrder } from '../utils/orderStatus';
import {
  notifyOrderPlaced,
  notifySellerNewOrder,
  notifyAdminRefundRequest,
} from '../services/notificationService';

export const createOrder = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const { items, shippingAddress, paymentMethod } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      throw new AppError('At least one item is required', 400);
    }

    if (!shippingAddress) {
      throw new AppError('Shipping address is required', 400);
    }

    if (!paymentMethod) {
      throw new AppError('Payment method is required', 400);
    }

    const resolvedItems: Array<{
      productId: string;
      name: string;
      price: number;
      quantity: number;
      total: number;
      image?: string;
    }> = [];

    for (const item of items) {
      const product = await Product.findById(item.productId);
      if (!product) {
        throw new AppError(`Product not found: ${item.productId}`, 404);
      }

      if (product.status !== 'active') {
        throw new AppError(`"${product.name}" is not available`, 400);
      }

      if (product.stock < item.quantity) {
        throw new AppError(
          `"${product.name}" only has ${product.stock} in stock (requested: ${item.quantity})`,
          400,
        );
      }

      resolvedItems.push({
        productId: product._id.toString(),
        name: product.name,
        price: product.price,
        quantity: item.quantity,
        total: product.price * item.quantity,
        image: product.images?.[0] || '',
      });
    }

    const subtotal = resolvedItems.reduce((sum, i) => sum + i.total, 0);
    const taxRate = 0;
    const shipping = 0;
    const total = subtotal + taxRate + shipping;

    const firstProduct = await Product.findById(resolvedItems[0].productId);

    const order = await Order.create({
      userId: req.user.userId,
      sellerId: firstProduct?.sellerId || req.user.userId,
      items: resolvedItems,
      subtotal,
      tax: taxRate,
      shipping,
      total,
      shippingAddress,
      paymentMethod,
      paymentStatus: 'paid',
      status: 'placed',
    });

    for (const item of resolvedItems) {
      await Product.findByIdAndUpdate(item.productId, {
        $inc: { stock: -item.quantity, totalSold: item.quantity, totalRevenue: item.total },
      });
    }

    await Cart.findOneAndUpdate(
      { userId: req.user.userId },
      { $set: { items: [] } },
    );

    notifyOrderPlaced(order);
    notifySellerNewOrder(order);

    res.status(201).json({ success: true, data: { order } });
  } catch (error) {
    next(error);
  }
};

export const getOrders = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const orders = await Order.find({ userId: req.user.userId })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: { orders } });
  } catch (error) {
    next(error);
  }
};

export const getOrderById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const order = await Order.findById(req.params.id).lean() as any;

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    if (order.userId.toString() !== req.user.userId) {
      throw new AppError('Unauthorized', 403);
    }

    res.json({ success: true, data: { order } });
  } catch (error) {
    next(error);
  }
};

export const updateOrderStatus = async (
  orderId: string,
  newStatus: string,
): Promise<void> => {
  const order = await Order.findById(orderId);
  if (!order) throw new Error('Order not found');

  if (!validateTransition(order.status, newStatus)) {
    throw new Error(`Cannot transition from "${order.status}" to "${newStatus}"`);
  }

  const wasCancelled = newStatus === 'cancelled';
  order.status = newStatus as typeof order.status;

  if (wasCancelled) {
    order.notes = `${order.notes ? order.notes + '\n' : ''}Cancelled on ${new Date().toISOString()}`;
    await order.save();
    await restoreStockForOrder(order);
  } else {
    await order.save();
  }
};

export const requestRefund = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const order = await Order.findById(req.params.id);
    if (!order) throw new AppError('Order not found', 404);
    if (order.userId.toString() !== req.user.userId) throw new AppError('Unauthorized', 403);
    if (order.status !== 'delivered') throw new AppError('Refund is only available for delivered orders', 400);
    if (order.refundStatus !== 'none') throw new AppError('Refund already requested or processed', 400);

    order.refundStatus = 'requested';
    order.notes = `${order.notes ? order.notes + '\n' : ''}Refund requested on ${new Date().toISOString()}${req.body.reason ? ': ' + req.body.reason : ''}`;
    await order.save();

    notifyAdminRefundRequest(order);

    res.json({ success: true, data: { order } });
  } catch (error) {
    next(error);
  }
};

export const getOrderTracking = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const order = await Order.findById(req.params.id).lean() as any;
    if (!order) throw new AppError('Order not found', 404);
    if (order.userId.toString() !== req.user.userId) throw new AppError('Unauthorized', 403);

    const steps: Array<{ key: string; label: string; date?: string; time?: string }> = [];
    const allStatuses = ['placed', 'packed', 'shipped', 'delivered'];
    const currentIdx = allStatuses.indexOf(order.status);

    for (let i = 0; i < allStatuses.length; i++) {
      const s = allStatuses[i];
      if (i <= currentIdx && currentIdx >= 0) {
        const d = i === 0 ? new Date(order.createdAt) : new Date(order.updatedAt);
        steps.push({
          key: s,
          label: s.charAt(0).toUpperCase() + s.slice(1),
          date: d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
          time: d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
        });
      } else {
        steps.push({ key: s, label: s.charAt(0).toUpperCase() + s.slice(1) });
      }
    }

    res.json({
      success: true,
      data: {
        currentStatus: order.status,
        refundStatus: order.refundStatus,
        trackingNumber: order.trackingNumber || null,
        trackingUrl: order.trackingUrl || null,
        cancelled: order.status === 'cancelled',
        steps,
        orderDate: new Date(order.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
        orderTime: new Date(order.createdAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
      },
    });
  } catch (error) {
    next(error);
  }
};