import { NotificationType, NotificationTarget } from '../models/Notification';
import { IOrder } from '../models/Order';
import { IWithdrawal } from '../models/Withdrawal';
import { IReview } from '../models/Review';
import { IReport, ReportCategory } from '../models/Report';
import { IProduct } from '../models/Product';
import { IUser, User } from '../models/User';
import { cancelCategoryLabel } from '../utils/cancelCategory';
import { sendPushNotification, initializeFirebase } from './fcm';
import {
  createNotification as createNotificationDoc,
  findUserFcmTokens,
  removeFcmToken,
} from '../modules/notifications/repositories/notificationRepository';

initializeFirebase();

interface CreateNotificationParams {
  title: string;
  body: string;
  type: NotificationType;
  target: NotificationTarget;
  targetId: string;
  senderId?: string;
  data?: Record<string, unknown>;
}

export const createNotification = async (params: CreateNotificationParams): Promise<void> => {
  try {
    await createNotificationDoc({
      title: params.title,
      body: params.body,
      type: params.type,
      target: params.target,
      targetId: params.targetId,
      senderId: params.senderId,
      data: params.data || {},
    });
  } catch (err) {
    console.error('NotificationService: Failed to create notification', err);
  }
};

const sendPushToUser = async (
  userId: string,
  title: string,
  body: string,
  data?: Record<string, string>,
): Promise<void> => {
  try {
    const user = await findUserFcmTokens(userId);
    if (!user || !user.fcmTokens?.length) {
      console.log(`NotificationService: User ${userId} has no registered device — skipping push`);
      return;
    }
    const { invalidTokens } = await sendPushNotification(user.fcmTokens, title, body, data);
    if (invalidTokens.length) {
      await Promise.all(invalidTokens.map((token) => removeFcmToken(userId, token)));
    }
  } catch (err) {
    console.error('NotificationService: Failed to send push to user', err);
  }
};

export const notifyOrderPlaced = async (order: IOrder): Promise<void> => {
  const title = 'Order Confirmed';
  const body = `Order #${order.orderNumber} has been placed successfully.`;
  const data = { orderId: order._id.toString(), type: 'order_placed' };

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'order',
      target: 'user',
      targetId: order.userId.toString(),
      data,
    }),
    sendPushToUser(order.userId.toString(), title, body, data),
  ]);
};

export const notifyOrderShipped = async (order: IOrder): Promise<void> => {
  const title = 'Order Shipped';
  const body = `Order #${order.orderNumber} has been shipped!${order.trackingNumber ? ` Tracking: ${order.trackingNumber}` : ''}`;
  const data = { orderId: order._id.toString(), type: 'order_shipped' };

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'shipping',
      target: 'user',
      targetId: order.userId.toString(),
      data,
    }),
    sendPushToUser(order.userId.toString(), title, body, data),
  ]);
};

export const notifyOrderDelivered = async (order: IOrder): Promise<void> => {
  const title = 'Order Delivered';
  const body = `Order #${order.orderNumber} has been delivered. Enjoy your purchase!`;
  const data = { orderId: order._id.toString(), type: 'order_delivered' };

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'order',
      target: 'user',
      targetId: order.userId.toString(),
      data,
    }),
    sendPushToUser(order.userId.toString(), title, body, data),
  ]);
};

export const notifyOrderCancelled = async (order: IOrder): Promise<void> => {
  const title = 'Order Cancelled';
  const body = `Order #${order.orderNumber} has been cancelled.`;
  const data = { orderId: order._id.toString(), type: 'order_cancelled' };

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'order',
      target: 'user',
      targetId: order.userId.toString(),
      data,
    }),
    sendPushToUser(order.userId.toString(), title, body, data),
  ]);
};

const dateTimeLabel = (date: Date | string): string =>
  new Date(date).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

export const notifySellerOrderCancelled = async (order: IOrder): Promise<void> => {
  const title = 'Order Cancelled by Customer';
  const body =
    `Order #${order.orderNumber}, placed on ${dateTimeLabel(order.createdAt)}, ` +
    `was cancelled by the customer on ${dateTimeLabel(new Date())}. ` +
    `Reason: ${cancelCategoryLabel(order.cancelCategory)}.`;
  const data = { orderId: order._id.toString(), type: 'order_cancelled_seller' };

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'seller',
      target: 'seller',
      targetId: order.sellerId.toString(),
      data,
    }),
    sendPushToUser(order.sellerId.toString(), title, body, data),
  ]);
};

export const notifyRefundRequested = async (order: IOrder): Promise<void> => {
  const title = 'Refund Request Submitted';
  const body = `Your refund request for order #${order.orderNumber} has been submitted. Our team will review it shortly.`;
  const data = { orderId: order._id.toString(), type: 'refund', refundStatus: 'requested' };

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'refund',
      target: 'user',
      targetId: order.userId.toString(),
      data,
    }),
    sendPushToUser(order.userId.toString(), title, body, data),
  ]);
};

export const notifyRefundStatusChange = async (
  order: IOrder,
  statusLabel: string,
): Promise<void> => {
  const approved = statusLabel === 'Approved';
  const title = approved ? 'Refund Approved' : 'Refund Cancelled';
  const body = approved
    ? `Great news! Your refund for order #${order.orderNumber} has been approved. The amount will be returned to you soon.`
    : `Your refund request for order #${order.orderNumber} was not approved. You can submit a new request from the order tracking page.`;
  const data = { orderId: order._id.toString(), type: 'refund', refundStatus: order.refundStatus };

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'refund',
      target: 'user',
      targetId: order.userId.toString(),
      data,
    }),
    sendPushToUser(order.userId.toString(), title, body, data),
  ]);
};

export const notifySellerNewOrder = async (order: IOrder): Promise<void> => {
  const title = 'New Order';
  const body = `New order #${order.orderNumber} has been placed. Total: $${order.total.toFixed(2)}`;
  const data = { orderId: order._id.toString(), type: 'new_order' };

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'seller',
      target: 'seller',
      targetId: order.sellerId.toString(),
      data,
    }),
    sendPushToUser(order.sellerId.toString(), title, body, data),
  ]);
};

export const notifyAdminRefundRequest = async (order: IOrder): Promise<void> => {
  const title = 'Refund Request';
  const body = `Refund requested for order #${order.orderNumber}. Amount: $${order.total.toFixed(2)}`;
  const data = { orderId: order._id.toString(), type: 'refund_request' };

  const admins = await User.find({ role: 'admin', isDeleted: { $ne: true } })
    .select('_id')
    .lean();

  await Promise.all(
    admins.map((admin) => {
      const targetId = admin._id.toString();
      return Promise.all([
        createNotification({
          title,
          body,
          type: 'refund',
          target: 'admin',
          targetId,
          data,
        }),
        sendPushToUser(targetId, title, body, data),
      ]);
    }),
  );
};

export const notifyAdminWithdrawalRequest = async (withdrawal: IWithdrawal): Promise<void> => {
  const title = 'Withdrawal Request';
  const body = `A seller requested a withdrawal of $${withdrawal.amount.toFixed(2)}`;
  const data = { withdrawalId: withdrawal._id.toString(), type: 'withdrawal_request' };

  const admins = await User.find({ role: 'admin', isDeleted: { $ne: true } })
    .select('_id')
    .lean();

  await Promise.all(
    admins.map((admin) => {
      const targetId = admin._id.toString();
      return Promise.all([
        createNotification({
          title,
          body,
          type: 'withdrawal',
          target: 'admin',
          targetId,
          data,
        }),
        sendPushToUser(targetId, title, body, data),
      ]);
    }),
  );
};

export const notifyAccountSuspended = async (
  user: IUser,
  endsAt: Date,
  reason?: string,
): Promise<void> => {
  const title = 'Account Suspended';
  const untilStr = endsAt.toLocaleDateString();
  const body = reason
    ? `Your account has been suspended until ${untilStr}. Reason: ${reason}`
    : `Your account has been suspended until ${untilStr}.`;
  const data = { type: 'account_suspended', endsAt: endsAt.toISOString() };
  const target: NotificationTarget = user.role === 'seller' ? 'seller' : 'user';
  const userId = (user._id as { toString(): string }).toString();

  await Promise.all([
    createNotification({ title, body, type: 'suspension', target, targetId: userId, data }),
    sendPushToUser(userId, title, body, data),
  ]);
};

export const notifySuspensionLifted = async (user: IUser): Promise<void> => {
  const title = 'Suspension Lifted';
  const body = 'Your account suspension has ended. You have full access again.';
  const data = { type: 'suspension_lifted' };
  const target: NotificationTarget = user.role === 'seller' ? 'seller' : 'user';
  const userId = (user._id as { toString(): string }).toString();

  await Promise.all([
    createNotification({ title, body, type: 'suspension', target, targetId: userId, data }),
    sendPushToUser(userId, title, body, data),
  ]);
};

// Distinct from notifyAccountSuspended: the seller can still log in and
// shop, only their seller dashboard is locked, so the copy is scoped to
// that instead of implying the whole account is unreachable.
export const notifySellerDashboardSuspended = async (
  user: IUser,
  reason?: string,
): Promise<void> => {
  const title = 'Seller Account Locked';
  const body = reason
    ? `Your seller dashboard has been locked. Reason: ${reason}`
    : 'Your seller dashboard has been locked pending review.';
  const data = { type: 'seller_dashboard_suspended' };
  const userId = (user._id as { toString(): string }).toString();

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'suspension',
      target: 'seller',
      targetId: userId,
      data,
    }),
    sendPushToUser(userId, title, body, data),
  ]);
};

export const notifySellerDashboardLifted = async (user: IUser): Promise<void> => {
  const title = 'Seller Account Reinstated';
  const body = 'Your seller dashboard has been unlocked. You have full access again.';
  const data = { type: 'seller_dashboard_lifted' };
  const userId = (user._id as { toString(): string }).toString();

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'suspension',
      target: 'seller',
      targetId: userId,
      data,
    }),
    sendPushToUser(userId, title, body, data),
  ]);
};

export const notifyWithdrawalAutoFiled = async (withdrawal: IWithdrawal): Promise<void> => {
  const title = 'Withdrawal Filed Automatically';
  const body = `We've filed a withdrawal request for your available balance ($${withdrawal.amount.toFixed(2)}) since your account was suspended. Our team will process it shortly.`;
  const data = { withdrawalId: withdrawal._id.toString(), type: 'withdrawal_auto_filed' };

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'withdrawal',
      target: 'seller',
      targetId: withdrawal.sellerId.toString(),
      data,
    }),
    sendPushToUser(withdrawal.sellerId.toString(), title, body, data),
  ]);
};

export const notifyPendingWithdrawalReminder = async (withdrawal: IWithdrawal): Promise<void> => {
  const title = 'Withdrawal Pending';
  const body = `You have a pending withdrawal request of $${withdrawal.amount.toFixed(2)}. Please confirm your payout details so our team can process it.`;
  const data = { withdrawalId: withdrawal._id.toString(), type: 'withdrawal_reminder' };

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'withdrawal',
      target: 'seller',
      targetId: withdrawal.sellerId.toString(),
      data,
    }),
    sendPushToUser(withdrawal.sellerId.toString(), title, body, data),
  ]);
};

export const notifyWithdrawalStatusChange = async (
  withdrawal: IWithdrawal,
  statusLabel: string,
): Promise<void> => {
  const title = 'Withdrawal Update';
  const body = `Your withdrawal of $${withdrawal.amount.toFixed(2)} was ${statusLabel}.`;
  const data = {
    withdrawalId: withdrawal._id.toString(),
    type: 'withdrawal',
    status: withdrawal.status,
  };

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'withdrawal',
      target: 'seller',
      targetId: withdrawal.sellerId.toString(),
      data,
    }),
    sendPushToUser(withdrawal.sellerId.toString(), title, body, data),
  ]);
};

export const notifyNewReview = async (
  review: IReview,
  product: { _id: { toString(): string }; name: string },
): Promise<void> => {
  const title = 'New Review';
  const body = `${product.name} received a ${review.rating}-star review.`;
  const data = {
    productId: product._id.toString(),
    reviewId: review._id.toString(),
    type: 'new_review',
  };

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'seller',
      target: 'seller',
      targetId: review.sellerId.toString(),
      data,
    }),
    sendPushToUser(review.sellerId.toString(), title, body, data),
  ]);
};

export const notifySellerApprovalStatus = async (
  seller: IUser,
  statusLabel: string,
): Promise<void> => {
  const title = 'Seller Account Update';
  const body = `Your seller account was ${statusLabel}.`;
  const data = { type: 'seller_status', status: statusLabel };

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'seller',
      target: 'seller',
      targetId: (seller._id as { toString(): string }).toString(),
      data,
    }),
    sendPushToUser((seller._id as { toString(): string }).toString(), title, body, data),
  ]);
};

export const notifySellerApplicationReceived = async (user: IUser): Promise<void> => {
  const title = 'Application Received';
  const body =
    "We've received your seller application. Our team will review it within 24-48 hours (it may take longer).";
  const data = { type: 'seller_application_received' };
  const userId = (user._id as { toString(): string }).toString();

  await Promise.all([
    createNotification({ title, body, type: 'seller', target: 'user', targetId: userId, data }),
    sendPushToUser(userId, title, body, data),
  ]);
};

export const notifyAdminNewSellerApplication = async (user: IUser): Promise<void> => {
  const title = 'New Seller Application';
  const body = `${user.firstName} ${user.lastName} applied to become a seller.`;
  const data = {
    type: 'seller_application_new',
    userId: (user._id as { toString(): string }).toString(),
  };

  const admins = await User.find({ role: 'admin', isDeleted: { $ne: true } })
    .select('_id')
    .lean();
  await Promise.all(
    admins.map((admin) => {
      const targetId = admin._id.toString();
      return Promise.all([
        createNotification({
          title,
          body,
          type: 'seller',
          target: 'admin',
          targetId,
          data,
        }),
        sendPushToUser(targetId, title, body, data),
      ]);
    }),
  );
};

// data.showSellerTerms signals the frontend to surface the Seller Terms &
// Service link, and data.forceTokenRefresh flags that the client must
// refresh its access token before seller-only routes will work — the JWT
// issued at last login still carries the old `role: 'customer'` claim.
export const notifySellerApplicationApproved = async (user: IUser): Promise<void> => {
  const title = "Congrats — You're Approved!";
  const body =
    "Your seller application was approved. We're excited to have you on the platform — please use it responsibly.";
  const data = {
    type: 'seller_application_approved',
    showSellerTerms: 'true',
    forceTokenRefresh: 'true',
  };
  const userId = (user._id as { toString(): string }).toString();

  await Promise.all([
    createNotification({ title, body, type: 'seller', target: 'seller', targetId: userId, data }),
    sendPushToUser(userId, title, body, data),
  ]);
};

export const notifySellerApplicationRejected = async (
  user: IUser,
  reason?: string,
): Promise<void> => {
  const title = 'Seller Application Update';
  const body = reason
    ? `Your seller application was not approved. Reason: ${reason}`
    : 'Your seller application was not approved.';
  const data = { type: 'seller_application_rejected' };
  const userId = (user._id as { toString(): string }).toString();

  await Promise.all([
    createNotification({ title, body, type: 'seller', target: 'user', targetId: userId, data }),
    sendPushToUser(userId, title, body, data),
  ]);
};

export const notifyOrderReceived = async (order: IOrder): Promise<void> => {
  const title = 'Order Received';
  const body = `Order #${order.orderNumber} was marked received by the customer.`;
  const data = { orderId: order._id.toString(), type: 'order_received' };

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'order',
      target: 'seller',
      targetId: order.sellerId.toString(),
      data,
    }),
    sendPushToUser(order.sellerId.toString(), title, body, data),
  ]);
};

export const notifyLowStock = async (product: IProduct): Promise<void> => {
  const isOutOfStock = product.stock <= 0;
  const title = isOutOfStock ? 'Out of Stock' : 'Low Stock';
  const body = isOutOfStock
    ? `${product.name} is now out of stock.`
    : `${product.name} is running low — only ${product.stock} left.`;
  const data = {
    productId: product._id.toString(),
    type: 'low_stock',
    stock: String(product.stock),
  };

  await Promise.all([
    createNotification({
      title,
      body,
      type: 'seller',
      target: 'seller',
      targetId: product.sellerId.toString(),
      data,
    }),
    sendPushToUser(product.sellerId.toString(), title, body, data),
  ]);
};

const targetForRole = (role: string): NotificationTarget => {
  if (role === 'seller') return 'seller';
  if (role === 'admin') return 'admin';
  return 'user';
};

export type BroadcastAudience = 'all' | 'customer' | 'seller';

export const notifyBroadcast = async (
  title: string,
  body: string,
  type: 'promotion' | 'system',
  audience: BroadcastAudience = 'all',
): Promise<void> => {
  const filter = audience === 'all' ? {} : { role: audience };
  const users = await User.find({ ...filter, isDeleted: { $ne: true } })
    .select('_id role')
    .lean();
  const data = { type: 'broadcast' };

  await Promise.all(
    users.map((u) => {
      const targetId = (u._id as { toString(): string }).toString();
      return Promise.all([
        createNotification({ title, body, type, target: targetForRole(u.role), targetId, data }),
        sendPushToUser(targetId, title, body, data),
      ]);
    }),
  );
};

// Same shape as notifyBroadcast but targeted at an explicit list of user IDs
// (the churn-recovery flow's selected customers) rather than a role-wide
// audience.
export const notifyChurnOffer = async (
  userIds: string[],
  title: string,
  body: string,
  extraData: Record<string, string> = {},
): Promise<void> => {
  const data = { type: 'churn_offer', ...extraData };
  await Promise.all(
    userIds.map((userId) =>
      Promise.all([
        createNotification({
          title,
          body,
          type: 'promotion',
          target: 'user',
          targetId: userId,
          data,
        }),
        sendPushToUser(userId, title, body, data),
      ]),
    ),
  );
};

const REPORT_CATEGORY_LABELS: Record<ReportCategory, string> = {
  misleading_listing: 'Misleading Listing',
  counterfeit: 'Counterfeit / Fake Product',
  abusive_content: 'Inappropriate Content',
  product_quality: 'Product Quality',
  other: 'Other',
};

export const notifySellerNewReport = async (
  report: IReport,
  product: { name: string },
): Promise<void> => {
  const title = 'Product Reported';
  const categoryLabel = REPORT_CATEGORY_LABELS[report.category] ?? 'Report';
  const body = `A customer reported "${product.name}" for ${categoryLabel}. Reason: ${report.reason}`;
  const data = {
    reportId: report._id.toString(),
    productId: report.productId.toString(),
    category: report.category,
    type: 'new_report',
  };
  const sellerId = report.sellerId.toString();

  await Promise.all([
    createNotification({ title, body, type: 'report', target: 'seller', targetId: sellerId, data }),
    sendPushToUser(sellerId, title, body, data),
  ]);
};

// Fires once when a seller's open-report count crosses 10 — a pattern
// worth admin's attention, distinct from every single report (which only
// notifies the seller).
export const notifyAdminReportThreshold = async (
  sellerId: string,
  count: number,
): Promise<void> => {
  const title = 'Seller Report Threshold Reached';
  const body = `A seller now has ${count} open reports against their products.`;
  const data = { sellerId, count: String(count), type: 'report_threshold' };

  const admins = await User.find({ role: 'admin', isDeleted: { $ne: true } })
    .select('_id')
    .lean();
  await Promise.all(
    admins.map((admin) => {
      const targetId = admin._id.toString();
      return Promise.all([
        createNotification({
          title,
          body,
          type: 'report',
          target: 'admin',
          targetId,
          data,
        }),
        sendPushToUser(targetId, title, body, data),
      ]);
    }),
  );
};

// Fires once at 50 open reports — a distinct, more urgent alert than the
// 10-report threshold, explicitly prompting admin to consider suspending
// the seller (Phase 2's suspend action).
export const notifyAdminConsiderSuspension = async (
  sellerId: string,
  count: number,
): Promise<void> => {
  const title = 'Consider Suspending This Seller';
  const body = `A seller has reached ${count} open reports. Consider reviewing their account for suspension.`;
  const data = { sellerId, count: String(count), type: 'report_suspend_consideration' };

  const admins = await User.find({ role: 'admin', isDeleted: { $ne: true } })
    .select('_id')
    .lean();
  await Promise.all(
    admins.map((admin) => {
      const targetId = admin._id.toString();
      return Promise.all([
        createNotification({
          title,
          body,
          type: 'report',
          target: 'admin',
          targetId,
          data,
        }),
        sendPushToUser(targetId, title, body, data),
      ]);
    }),
  );
};

// Admin-triggered warning sent directly to a seller once they've built up a
// pattern of open reports — spells out exactly how many, of what kind, and
// against which products, so it reads as a specific, actionable notice
// rather than a vague "you've been reported" message.
export const notifySellerStrikeWarning = async (
  sellerId: string,
  summary: {
    total: number;
    byCategory: Partial<Record<ReportCategory, number>>;
    productNames: string[];
  },
): Promise<void> => {
  const title = 'Warning: Reports Against Your Account';
  const categoryBreakdown = Object.entries(summary.byCategory)
    .map(
      ([category, count]) =>
        `${count} ${REPORT_CATEGORY_LABELS[category as ReportCategory] ?? category}`,
    )
    .join(', ');
  const productList = summary.productNames.join(', ');
  const body =
    `You currently have ${summary.total} open report${summary.total === 1 ? '' : 's'} against your account ` +
    `(${categoryBreakdown}). Affected product${summary.productNames.length === 1 ? '' : 's'}: ${productList}. ` +
    `Please address these issues — continued reports may result in a suspension.`;
  const data = {
    type: 'seller_strike_warning',
    total: String(summary.total),
    sellerId,
  };

  await Promise.all([
    createNotification({ title, body, type: 'report', target: 'seller', targetId: sellerId, data }),
    sendPushToUser(sellerId, title, body, data),
  ]);
};

export const notifyReportReply = async (
  report: IReport,
  repliedBy: 'seller' | 'admin',
): Promise<void> => {
  const title = 'Report Update';
  const body =
    repliedBy === 'seller'
      ? 'The seller replied to your report.'
      : 'Our team replied to your report.';
  const data = { reportId: report._id.toString(), type: 'report_reply' };
  const reporterId = report.reporterId.toString();

  await Promise.all([
    createNotification({ title, body, type: 'report', target: 'user', targetId: reporterId, data }),
    sendPushToUser(reporterId, title, body, data),
  ]);

  // Keep the seller in the loop when admin posts into the thread too.
  if (repliedBy === 'admin') {
    const sellerTitle = 'Report Update';
    const sellerBody = 'Our team replied to a report against one of your products.';
    const sellerId = report.sellerId.toString();
    await Promise.all([
      createNotification({
        title: sellerTitle,
        body: sellerBody,
        type: 'report',
        target: 'seller',
        targetId: sellerId,
        data,
      }),
      sendPushToUser(sellerId, sellerTitle, sellerBody, data),
    ]);
  }
};
