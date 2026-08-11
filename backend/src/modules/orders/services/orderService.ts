import { AppError } from '../../../errors';
import {
  validateTransition,
  restoreStockForOrder,
  recordDeliveredSale,
} from '../../../utils/orderStatus';
import * as orderRepository from '../repositories/orderRepository';
import * as productRepository from '../../products/repositories/productRepository';
import { bumpInterest } from '../../../utils/interests';
import {
  notifyOrderPlaced,
  notifySellerNewOrder,
  notifyAdminRefundRequest,
  notifyRefundRequested,
  notifyOrderCancelled,
  notifySellerOrderCancelled,
  notifyOrderReceived,
} from '../../../services/notificationService';
import { Types } from 'mongoose';
import type { ShippingAddressDto } from '../dto/orderDto';
import type { IOrder, RefundCategory, CancelCategory } from '../../../models/Order';
import { refundCategoryLabel } from '../../../utils/refundCategory';
import { validateCoupon, redeemCoupon, computeDiscount } from '../../../utils/couponService';

export const createOrder = async (
  userId: string,
  body: {
    items: Array<{ productId: string; quantity: number }>;
    shippingAddress: ShippingAddressDto;
    paymentMethod: string;
    couponCode?: string;
  },
) => {
  const { items, shippingAddress, paymentMethod, couponCode } = body;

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

    if (product.status !== 'active' || product.isDeleted || product.hiddenByAccountAction) {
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
      image: product.images?.[0]?.url || '',
    });

    await bumpInterest(userId, product.category, 3);
  }

  const subtotal = resolvedItems.reduce((sum, i) => sum + i.total, 0);
  const taxRate = 0;
  const shipping = 0;

  // Re-validated here against the server-derived subtotal — never the
  // client's — exactly like price/stock above; a coupon "applied" during
  // checkout preview is not trusted to still be valid moments later.
  let discount = 0;
  let redeemedCoupon: Awaited<ReturnType<typeof validateCoupon>> | null = null;
  if (couponCode) {
    redeemedCoupon = await validateCoupon(couponCode, userId, subtotal);
    discount = computeDiscount(redeemedCoupon, subtotal);
  }

  const total = Math.max(0, subtotal + taxRate + shipping - discount);

  const firstProduct = await productRepository.findProductById(resolvedItems[0].productId);

  const order = await orderRepository.createOrder({
    userId: new Types.ObjectId(userId),
    sellerId: firstProduct?.sellerId || new Types.ObjectId(userId),
    items: resolvedItems.map((i) => ({ ...i, productId: new Types.ObjectId(i.productId) })),
    subtotal,
    tax: taxRate,
    shipping,
    discount,
    couponCode: redeemedCoupon?.code,
    total,
    shippingAddress,
    paymentMethod,
    paymentStatus: 'paid',
    status: 'placed',
  });

  if (redeemedCoupon) {
    await redeemCoupon(redeemedCoupon._id as Types.ObjectId);
  }

  // Only reserve stock at placement — totalSold/totalRevenue are recorded
  // once the order actually reaches 'delivered' (see updateOrderStatus),
  // since a placed order can still be cancelled before then.
  for (const item of resolvedItems) {
    await productRepository.incrementProductStats(item.productId, -item.quantity, 0, 0);
  }

  notifyOrderPlaced(order);
  notifySellerNewOrder(order);

  return { order };
};

export const validateCouponForCheckout = async (userId: string, code: string, subtotal: number) => {
  if (typeof subtotal !== 'number' || subtotal <= 0) {
    throw new AppError('A valid order subtotal is required', 400);
  }
  const coupon = await validateCoupon(code, userId, subtotal);
  const discount = computeDiscount(coupon, subtotal);
  return {
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    discount,
    total: Math.max(0, subtotal - discount),
  };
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
    if (newStatus === 'delivered') {
      await recordDeliveredSale(order);
    }
  }
};

export const cancelOrder = async (
  userId: string,
  orderId: string,
  category: CancelCategory,
  reason: string,
) => {
  const order = await orderRepository.findOrderById(orderId);
  if (!order) throw new AppError('Order not found', 404);
  if (order.userId.toString() !== userId) throw new AppError('Unauthorized', 403);
  if (!validateTransition(order.status, 'cancelled')) {
    throw new AppError(`Cannot cancel an order that is already "${order.status}"`, 400);
  }

  order.status = 'cancelled';
  order.cancelCategory = category;
  order.cancelReason = reason;
  order.notes = `${order.notes ? order.notes + '\n' : ''}Cancelled by customer on ${new Date().toISOString()}`;
  await orderRepository.saveOrder(order);
  await restoreStockForOrder(order);

  notifyOrderCancelled(order);
  notifySellerOrderCancelled(order);

  return { order };
};

export const markOrderReceived = async (userId: string, orderId: string) => {
  const order = await orderRepository.findOrderById(orderId);
  if (!order) throw new AppError('Order not found', 404);
  if (order.userId.toString() !== userId) throw new AppError('Unauthorized', 403);
  if (!validateTransition(order.status, 'received')) {
    throw new AppError(`Cannot mark as received from status "${order.status}"`, 400);
  }

  order.status = 'received';
  await orderRepository.saveOrder(order);

  notifyOrderReceived(order);

  return { order };
};

export const requestRefund = async (
  userId: string,
  orderId: string,
  category: RefundCategory,
  reason: string,
) => {
  const order = await orderRepository.findOrderById(orderId);
  if (!order) throw new AppError('Order not found', 404);
  if (order.userId.toString() !== userId) throw new AppError('Unauthorized', 403);
  if (order.status !== 'delivered' && order.status !== 'received')
    throw new AppError('Refund is only available for delivered orders', 400);

  // First request, or exactly one re-request allowed after a rejection.
  // A second rejection (or any approval) ends the refund journey.
  const refundRequestCount = order.refundRequestCount ?? 0;
  const canReRequest = order.refundStatus === 'rejected' && refundRequestCount === 1;
  if (order.refundStatus !== 'none' && !canReRequest)
    throw new AppError('Refund already requested or processed', 400);

  order.refundStatus = 'requested';
  order.refundRequestCount = refundRequestCount + 1;
  order.refundCategory = category;
  order.refundReason = reason;
  // Kept as a chronological audit trail (distinct from refundCategory/
  // refundReason, which always reflect only the current request) — admin
  // approve/reject actions append to this same log below.
  order.notes = `${order.notes ? order.notes + '\n' : ''}Refund requested on ${new Date().toISOString()}: ${refundCategoryLabel(category)} — ${reason}`;
  await orderRepository.saveOrder(order);

  await Promise.all([notifyRefundRequested(order), notifyAdminRefundRequest(order)]);

  return { order };
};

export const getOrderTracking = async (userId: string, orderId: string) => {
  const order = await orderRepository.findOrderByIdLean(orderId);
  if (!order) throw new AppError('Order not found', 404);
  if (order.userId.toString() !== userId) throw new AppError('Unauthorized', 403);

  const steps: Array<{ key: string; label: string; date?: string; time?: string }> = [];
  const allStatuses = ['placed', 'packed', 'shipped', 'delivered'];
  const currentIdx = allStatuses.indexOf(order.status === 'received' ? 'delivered' : order.status);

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
    refundRequestCount: order.refundRequestCount ?? 0,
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
