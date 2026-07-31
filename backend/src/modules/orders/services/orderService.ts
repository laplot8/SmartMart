import { AppError } from '../../../errors';
import { validateTransition, restoreStockForOrder } from '../../../utils/orderStatus';
import * as orderRepository from '../repositories/orderRepository';
import * as productRepository from '../../products/repositories/productRepository';
import * as cartRepository from '../../cart/repositories/cartRepository';
import {
  notifyOrderPlaced,
  notifySellerNewOrder,
  notifyAdminRefundRequest,
} from '../../../services/notificationService';
import { Types } from 'mongoose';
import type { ShippingAddressDto } from '../dto/orderDto';
import type { IOrder } from '../../../models/Order';

export const createOrder = async (
  userId: string,
  body: {
    items: Array<{ productId: string; quantity: number }>;
    shippingAddress: ShippingAddressDto;
    paymentMethod: string;
  },
) => {
  const { items, shippingAddress, paymentMethod } = body;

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
    const product = await productRepository.findProductById(item.productId);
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

  const firstProduct = await productRepository.findProductById(resolvedItems[0].productId);

  const order = await orderRepository.createOrder({
    userId: new Types.ObjectId(userId),
    sellerId: firstProduct?.sellerId || new Types.ObjectId(userId),
    items: resolvedItems.map((i) => ({ ...i, productId: new Types.ObjectId(i.productId) })),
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
    await productRepository.incrementProductStats(
      item.productId,
      -item.quantity,
      item.quantity,
      item.total,
    );
  }

  await cartRepository.clearCartItems(userId);

  notifyOrderPlaced(order);
  notifySellerNewOrder(order);

  return { order };
};

export const getOrders = async (userId: string) => {
  const orders = await orderRepository.findOrdersByUserId(userId);
  return { orders };
};

export const getOrderById = async (userId: string, orderId: string) => {
  const order = await orderRepository.findOrderByIdLean(orderId);

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  if (order.userId.toString() !== userId) {
    throw new AppError('Unauthorized', 403);
  }

  return { order };
};

export const updateOrderStatus = async (orderId: string, newStatus: string): Promise<void> => {
  const order = await orderRepository.findOrderById(orderId);
  if (!order) throw new Error('Order not found');

  if (!validateTransition(order.status, newStatus)) {
    throw new Error(`Cannot transition from "${order.status}" to "${newStatus}"`);
  }

  const wasCancelled = newStatus === 'cancelled';
  order.status = newStatus as IOrder['status'];

  if (wasCancelled) {
    order.notes = `${order.notes ? order.notes + '\n' : ''}Cancelled on ${new Date().toISOString()}`;
    await orderRepository.saveOrder(order);
    await restoreStockForOrder(order);
  } else {
    await orderRepository.saveOrder(order);
  }
};

export const requestRefund = async (userId: string, orderId: string, reason?: string) => {
  const order = await orderRepository.findOrderById(orderId);
  if (!order) throw new AppError('Order not found', 404);
  if (order.userId.toString() !== userId) throw new AppError('Unauthorized', 403);
  if (order.status !== 'delivered')
    throw new AppError('Refund is only available for delivered orders', 400);
  if (order.refundStatus !== 'none')
    throw new AppError('Refund already requested or processed', 400);

  order.refundStatus = 'requested';
  order.notes = `${order.notes ? order.notes + '\n' : ''}Refund requested on ${new Date().toISOString()}${reason ? ': ' + reason : ''}`;
  await orderRepository.saveOrder(order);

  notifyAdminRefundRequest(order);

  return { order };
};

export const getOrderTracking = async (userId: string, orderId: string) => {
  const order = await orderRepository.findOrderByIdLean(orderId);
  if (!order) throw new AppError('Order not found', 404);
  if (order.userId.toString() !== userId) throw new AppError('Unauthorized', 403);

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

  return {
    currentStatus: order.status,
    refundStatus: order.refundStatus,
    trackingNumber: order.trackingNumber || null,
    trackingUrl: order.trackingUrl || null,
    cancelled: order.status === 'cancelled',
    steps,
    orderDate: new Date(order.createdAt).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
    orderTime: new Date(order.createdAt).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }),
  };
};
