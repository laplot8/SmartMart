import { AppError } from '../../../errors';
import {
  validateTransition,
  restoreStockForOrder,
  recordDeliveredSale,
} from '../../../utils/orderStatus';
import * as orderRepository from '../repositories/orderRepository';
import * as productRepository from '../../products/repositories/productRepository';
import { bumpInterest } from '../../../utils/interests';
import { penalizeOrderCancellation, rewardCleanOrderCompletion } from '../../../utils/honorScore';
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
import {
  validateCoupon,
  redeemCoupon,
  computeDiscount,
  claimCouponUserSlot,
  releaseCouponUserSlot,
} from '../../../utils/couponService';

export const createOrder = async (
  userId: string,
  body: {
    items: Array<{ productId: string; quantity: number; color?: string }>;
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
    color?: string;
  }> = [];

  // An order carries exactly one sellerId (see orderRepository.createOrder
  // below), so a cart mixing products from different sellers would silently
  // attribute the whole order to whichever product happened to resolve
  // first — the other seller(s) would never see the order, get no
  // notification, no earnings, while their stock still decremented. The
  // frontend cart has no seller-awareness to prevent this itself, so it's
  // rejected here with a clear message rather than left as a silent
  // data-integrity bug. Splitting into one order per seller is the real
  // fix but is a larger checkout/UI redesign, not a same-pass change.
  let firstSellerId: string | null = null;

  for (const item of items) {
    const product = await productRepository.findProductById(item.productId);
    if (!product) {
      throw new AppError(`Product not found: ${item.productId}`, 404);
    }

    if (product.status !== 'active' || product.isDeleted || product.hiddenByAccountAction) {
      throw new AppError(`"${product.name}" is not available`, 400);
    }

    const productSellerId = product.sellerId.toString();
    if (firstSellerId === null) {
      firstSellerId = productSellerId;
    } else if (productSellerId !== firstSellerId) {
      throw new AppError(
        'Your cart has items from more than one seller. Check out each seller separately.',
        400,
      );
    }

    // Price/image (and stock, when the variant tracks its own) are always
    // re-derived server-side from the live product/variant — never trusted
    // from the client's cart snapshot, same as the flat-price path below.
    const variant = item.color ? product.variants?.find((v) => v.color === item.color) : undefined;
    if (item.color && !variant) {
      throw new AppError(`"${product.name}" has no "${item.color}" color option`, 400);
    }

    const effectiveStock = variant?.stock ?? product.stock;
    if (effectiveStock < item.quantity) {
      throw new AppError(
        `"${product.name}"${item.color ? ` (${item.color})` : ''} only has ${effectiveStock} in stock (requested: ${item.quantity})`,
        400,
      );
    }

    const effectivePrice =
      variant && product.hasVariantPricing && variant.priceOverride != null
        ? variant.priceOverride
        : product.price;
    const effectiveImage = variant?.images?.[0]?.url || product.images?.[0]?.url || '';

    resolvedItems.push({
      productId: product._id.toString(),
      name: product.name,
      price: effectivePrice,
      quantity: item.quantity,
      total: effectivePrice * item.quantity,
      image: effectiveImage,
      color: item.color,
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
  let couponSlotClaimed = false;
  if (couponCode) {
    redeemedCoupon = await validateCoupon(couponCode, userId, subtotal);
    // Claimed here, before any stock work — the atomic, race-safe guard
    // behind validateCoupon's friendly-but-non-atomic per-user check above
    // (see claimCouponUserSlot's own comment for why the count check alone
    // isn't enough under concurrent requests).
    const claimed = await claimCouponUserSlot(
      redeemedCoupon._id as Types.ObjectId,
      userId,
      redeemedCoupon.perUserLimit ?? 1,
    );
    if (!claimed) {
      throw new AppError('You have already used this coupon', 409);
    }
    couponSlotClaimed = true;
    discount = computeDiscount(redeemedCoupon, subtotal);
  }

  const total = Math.max(0, subtotal + taxRate + shipping - discount);

  const firstProduct = await productRepository.findProductById(resolvedItems[0].productId);

  // Reserved atomically (see reserveStock) BEFORE the order document exists,
  // so a failed reservation never leaves behind an order with no real stock
  // backing it. The earlier `effectiveStock < item.quantity` check above is
  // only a fast, friendly pre-check — concurrent requests can still race
  // past it, which is exactly what this conditional-update step guards
  // against; any reservations already made in this attempt are rolled back
  // before surfacing the failure.
  const reserved: Array<{ productId: string; quantity: number; color?: string }> = [];
  for (const item of resolvedItems) {
    const updated = await productRepository.reserveStock(item.productId, item.quantity, item.color);
    if (!updated) {
      if (reserved.length > 0) {
        await productRepository.restoreStockForOrder(
          reserved.map((r) => ({
            productId: r.productId,
            quantity: r.quantity,
            total: 0,
            color: r.color,
          })),
        );
      }
      if (couponSlotClaimed) {
        await releaseCouponUserSlot(redeemedCoupon!._id as Types.ObjectId, userId);
      }
      throw new AppError(
        `"${item.name}"${item.color ? ` (${item.color})` : ''} no longer has enough stock (requested: ${item.quantity})`,
        409,
      );
    }
    reserved.push({ productId: item.productId, quantity: item.quantity, color: item.color });
  }

  let order;
  try {
    order = await orderRepository.createOrder({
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
  } catch (err) {
    await productRepository.restoreStockForOrder(
      reserved.map((r) => ({
        productId: r.productId,
        quantity: r.quantity,
        total: 0,
        color: r.color,
      })),
    );
    if (couponSlotClaimed) {
      await releaseCouponUserSlot(redeemedCoupon!._id as Types.ObjectId, userId);
    }
    throw err;
  }

  if (redeemedCoupon) {
    try {
      await redeemCoupon(redeemedCoupon._id as Types.ObjectId);
    } catch (err) {
      await releaseCouponUserSlot(redeemedCoupon._id as Types.ObjectId, userId);
      throw err;
    }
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
  if (newStatus === 'delivered') {
    order.deliveredAt = new Date();
  }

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
  // Awaited (not fire-and-forget, unlike the notifications above) — honor
  // score is core state a user can immediately go check (dashboard refocus,
  // pull-to-refresh), not a best-effort side channel. Returning the response
  // before this lands created a real race: a fast-enough subsequent fetch
  // would read the pre-penalty score, "fixing itself" only once the
  // fire-and-forget write eventually completed — which is exactly what made
  // it look like it needed a logout/login to update.
  try {
    await penalizeOrderCancellation(userId, orderId);
  } catch (err) {
    console.error('Failed to apply honor-score penalty for order cancellation:', err);
  }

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
  // Awaited (not fire-and-forget) — see the matching comment in cancelOrder
  // above for why: honor score is core state, not a best-effort side
  // channel, and returning before this landed is what made a fast
  // subsequent fetch see the pre-reward score.
  try {
    await rewardCleanOrderCompletion(userId, orderId);
  } catch (err) {
    console.error('Failed to apply honor-score reward for order completion:', err);
  }
  // The seller earns the same clean-completion reward as the buyer here —
  // until now sellers only ever lost honor score (cancellations) and never
  // gained any back through good performance, which meant a seller's score
  // could only trend downward over time aside from the passive recovery job.
  try {
    await rewardCleanOrderCompletion(order.sellerId.toString(), orderId);
  } catch (err) {
    console.error('Failed to apply honor-score reward for seller order completion:', err);
  }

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

  // Refund window is per-product (Product.refundPeriodDays, seller-set,
  // never hard-coded) — an order can only be refunded within the tightest
  // window among its own items, measured from when it was actually
  // delivered, not from when it was placed.
  if (order.deliveredAt) {
    const productIds = order.items.map((item) => item.productId);
    const products = await productRepository.findProductsByIds(productIds);
    const refundPeriodDays = products.length
      ? Math.min(...products.map((p) => p.refundPeriodDays ?? 7))
      : 7;
    const windowEnd = new Date(order.deliveredAt);
    windowEnd.setDate(windowEnd.getDate() + refundPeriodDays);
    if (new Date() > windowEnd) {
      throw new AppError(
        `The refund window for this order (${refundPeriodDays} day${refundPeriodDays === 1 ? '' : 's'} after delivery) has expired`,
        400,
      );
    }
  }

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
