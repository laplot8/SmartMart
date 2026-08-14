import { NotificationType, NotificationTarget, INotification } from '../models/Notification';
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

export const createNotification = async (
  params: CreateNotificationParams,
): Promise<INotification | null> => {
  try {
    return await createNotificationDoc({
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
    return null;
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

// Creates the DB notification first, then sends the push carrying that same
// document's own _id (as `notificationId`) in its data payload. Without this,
// a push-tap has no way to mark the specific notification read — it can only
// navigate — which is what forced a second, in-app tap to actually clear it.
//
// `pushDelayMs` delays only the push half, never the DB write: a caller
// that needs to wait out some external race (e.g. the client registering
// its FCM device token right after login — see WELCOME_PUSH_DELAY_MS in
// authService) still gets the in-app notification/badge showing up
// immediately. Delaying the whole dispatch() call at the call site instead
// (as welcome/welcome-back notifications used to) delays the DB write too,
// so the notification is invisible in the in-app list for that whole
// window — easy to mistake for "it never arrived" if nobody happens to
// check back after the delay.
const dispatch = async (
  params: CreateNotificationParams,
  pushDelayMs = 0,
): Promise<INotification | null> => {
  const doc = await createNotification(params);
  const pushData: Record<string, string> = {
    ...((params.data as Record<string, string> | undefined) ?? {}),
  };
  if (doc?._id) {
    pushData.notificationId = (doc._id as { toString(): string }).toString();
  }
  if (pushDelayMs > 0) {
    setTimeout(() => {
      sendPushToUser(params.targetId, params.title, params.body, pushData);
    }, pushDelayMs);
  } else {
    await sendPushToUser(params.targetId, params.title, params.body, pushData);
  }
  return doc;
};

export const notifyOrderPlaced = async (order: IOrder): Promise<void> => {
  await dispatch({
    title: 'Order Confirmed',
    body: `Order #${order.orderNumber} has been placed successfully.`,
    type: 'order',
    target: 'user',
    targetId: order.userId.toString(),
    data: { orderId: order._id.toString(), type: 'order_placed' },
  });
};

export const notifyOrderShipped = async (order: IOrder): Promise<void> => {
  await dispatch({
    title: 'Order Shipped',
    body: `Order #${order.orderNumber} has been shipped!${order.trackingNumber ? ` Tracking: ${order.trackingNumber}` : ''}`,
    type: 'shipping',
    target: 'user',
    targetId: order.userId.toString(),
    data: { orderId: order._id.toString(), type: 'order_shipped' },
  });
};

export const notifyOrderDelivered = async (order: IOrder): Promise<void> => {
  await dispatch({
    title: 'Order Delivered',
    body: `Order #${order.orderNumber} has been delivered. Enjoy your purchase!`,
    type: 'order',
    target: 'user',
    targetId: order.userId.toString(),
    data: { orderId: order._id.toString(), type: 'order_delivered' },
  });
};

export const notifyOrderCancelled = async (order: IOrder): Promise<void> => {
  await dispatch({
    title: 'Order Cancelled',
    body: `Order #${order.orderNumber} has been cancelled.`,
    type: 'order',
    target: 'user',
    targetId: order.userId.toString(),
    data: { orderId: order._id.toString(), type: 'order_cancelled' },
  });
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
  const body =
    `Order #${order.orderNumber}, placed on ${dateTimeLabel(order.createdAt)}, ` +
    `was cancelled by the customer on ${dateTimeLabel(new Date())}. ` +
    `Reason: ${cancelCategoryLabel(order.cancelCategory)}.`;

  await dispatch({
    title: 'Order Cancelled by Customer',
    body,
    type: 'seller',
    target: 'seller',
    targetId: order.sellerId.toString(),
    data: { orderId: order._id.toString(), type: 'order_cancelled_seller' },
  });
};

export const notifyRefundRequested = async (order: IOrder): Promise<void> => {
  await dispatch({
    title: 'Refund Request Submitted',
    body: `Your refund request for order #${order.orderNumber} has been submitted. Our team will review it shortly.`,
    type: 'refund',
    target: 'user',
    targetId: order.userId.toString(),
    data: { orderId: order._id.toString(), type: 'refund', refundStatus: 'requested' },
  });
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

  await dispatch({
    title,
    body,
    type: 'refund',
    target: 'user',
    targetId: order.userId.toString(),
    data: { orderId: order._id.toString(), type: 'refund', refundStatus: order.refundStatus },
  });
};

export const notifySellerNewOrder = async (order: IOrder): Promise<void> => {
  await dispatch({
    title: 'New Order',
    body: `New order #${order.orderNumber} has been placed. Total: $${order.total.toFixed(2)}`,
    type: 'seller',
    target: 'seller',
    targetId: order.sellerId.toString(),
    data: { orderId: order._id.toString(), type: 'new_order' },
  });
};

export const notifyAdminRefundRequest = async (order: IOrder): Promise<void> => {
  const title = 'Refund Request';
  const body = `Refund requested for order #${order.orderNumber}. Amount: $${order.total.toFixed(2)}`;
  const data = { orderId: order._id.toString(), type: 'refund_request' };

  const admins = await User.find({ role: 'admin', isDeleted: { $ne: true } })
    .select('_id')
    .lean();

  await Promise.all(
    admins.map((admin) =>
      dispatch({
        title,
        body,
        type: 'refund',
        target: 'admin',
        targetId: admin._id.toString(),
        data,
      }),
    ),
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
    admins.map((admin) =>
      dispatch({
        title,
        body,
        type: 'withdrawal',
        target: 'admin',
        targetId: admin._id.toString(),
        data,
      }),
    ),
  );
};

export const notifyAccountSuspended = async (
  user: IUser,
  endsAt: Date,
  reason?: string,
  isRepeat = false,
): Promise<void> => {
  const untilStr = endsAt.toLocaleDateString();
  const repeatText = isRepeat ? ' once again' : '';
  const body = reason
    ? `Your account has been suspended${repeatText} until ${untilStr}. Reason: ${reason}`
    : `Your account has been suspended${repeatText} until ${untilStr}.`;
  const target: NotificationTarget = user.role === 'seller' ? 'seller' : 'user';
  const userId = (user._id as { toString(): string }).toString();

  await dispatch({
    title: 'Account Suspended',
    body,
    type: 'suspension',
    target,
    targetId: userId,
    data: { type: 'account_suspended', endsAt: endsAt.toISOString() },
  });
};

export const notifySuspensionLifted = async (user: IUser): Promise<void> => {
  const target: NotificationTarget = user.role === 'seller' ? 'seller' : 'user';
  const userId = (user._id as { toString(): string }).toString();

  await dispatch({
    title: 'Suspension Lifted',
    body: 'Your account suspension has ended. You have full access again.',
    type: 'suspension',
    target,
    targetId: userId,
    data: { type: 'suspension_lifted' },
  });
};

// Distinct from notifyAccountSuspended: the seller can still log in and
// shop, only their seller dashboard is locked, so the copy is scoped to
// that instead of implying the whole account is unreachable.
export const notifySellerDashboardSuspended = async (
  user: IUser,
  reason?: string,
): Promise<void> => {
  const body = reason
    ? `Your seller dashboard has been locked. Reason: ${reason}`
    : 'Your seller dashboard has been locked pending review.';
  const userId = (user._id as { toString(): string }).toString();

  await dispatch({
    title: 'Seller Account Locked',
    body,
    type: 'suspension',
    target: 'seller',
    targetId: userId,
    data: { type: 'seller_dashboard_suspended' },
  });
};

export const notifySellerDashboardLifted = async (user: IUser): Promise<void> => {
  const userId = (user._id as { toString(): string }).toString();

  await dispatch({
    title: 'Seller Account Reinstated',
    body: 'Your seller dashboard has been unlocked. You have full access again.',
    type: 'suspension',
    target: 'seller',
    targetId: userId,
    data: { type: 'seller_dashboard_lifted' },
  });
};

export const notifyWithdrawalAutoFiled = async (withdrawal: IWithdrawal): Promise<void> => {
  await dispatch({
    title: 'Withdrawal Filed Automatically',
    body: `We've filed a withdrawal request for your available balance ($${withdrawal.amount.toFixed(2)}) since your account was suspended. Our team will process it shortly.`,
    type: 'withdrawal',
    target: 'seller',
    targetId: withdrawal.sellerId.toString(),
    data: { withdrawalId: withdrawal._id.toString(), type: 'withdrawal_auto_filed' },
  });
};

export const notifyPendingWithdrawalReminder = async (withdrawal: IWithdrawal): Promise<void> => {
  await dispatch({
    title: 'Withdrawal Pending',
    body: `You have a pending withdrawal request of $${withdrawal.amount.toFixed(2)}. Please confirm your payout details so our team can process it.`,
    type: 'withdrawal',
    target: 'seller',
    targetId: withdrawal.sellerId.toString(),
    data: { withdrawalId: withdrawal._id.toString(), type: 'withdrawal_reminder' },
  });
};

export const notifyWithdrawalStatusChange = async (
  withdrawal: IWithdrawal,
  statusLabel: string,
): Promise<void> => {
  await dispatch({
    title: 'Withdrawal Update',
    body: `Your withdrawal of $${withdrawal.amount.toFixed(2)} was ${statusLabel}.`,
    type: 'withdrawal',
    target: 'seller',
    targetId: withdrawal.sellerId.toString(),
    data: {
      withdrawalId: withdrawal._id.toString(),
      type: 'withdrawal',
      status: withdrawal.status,
    },
  });
};

export const notifyNewReview = async (
  review: IReview,
  product: { _id: { toString(): string }; name: string },
): Promise<void> => {
  await dispatch({
    title: 'New Review',
    body: `${product.name} received a ${review.rating}-star review.`,
    type: 'seller',
    target: 'seller',
    targetId: review.sellerId.toString(),
    data: {
      productId: product._id.toString(),
      reviewId: review._id.toString(),
      type: 'new_review',
    },
  });
};

export const notifySellerApprovalStatus = async (
  seller: IUser,
  statusLabel: string,
): Promise<void> => {
  const userId = (seller._id as { toString(): string }).toString();

  await dispatch({
    title: 'Seller Account Update',
    body: `Your seller account was ${statusLabel}.`,
    type: 'seller',
    target: 'seller',
    targetId: userId,
    data: { type: 'seller_status', status: statusLabel },
  });
};

export const notifySellerApplicationReceived = async (user: IUser): Promise<void> => {
  const userId = (user._id as { toString(): string }).toString();

  await dispatch({
    title: 'Application Received',
    body: "We've received your seller application. Our team will review it within 24-48 hours (it may take longer).",
    type: 'seller',
    target: 'user',
    targetId: userId,
    data: { type: 'seller_application_received' },
  });
};

export const notifyAdminNewSellerApplication = async (user: IUser): Promise<void> => {
  const title = 'New Seller Application';
  const body = `${user.firstName} ${user.lastName} applied to become a seller.`;
  const applicantId = (user._id as { toString(): string }).toString();
  const data = { type: 'seller_application_new', userId: applicantId };

  const admins = await User.find({ role: 'admin', isDeleted: { $ne: true } })
    .select('_id')
    .lean();
  await Promise.all(
    admins.map((admin) =>
      dispatch({
        title,
        body,
        type: 'seller',
        target: 'admin',
        targetId: admin._id.toString(),
        data,
      }),
    ),
  );
};

// data.showSellerTerms signals the frontend to surface the Seller Terms &
// Service link, and data.forceTokenRefresh flags that the client must
// refresh its access token before seller-only routes will work — the JWT
// issued at last login still carries the old `role: 'customer'` claim.
export const notifySellerApplicationApproved = async (user: IUser): Promise<void> => {
  const userId = (user._id as { toString(): string }).toString();

  await dispatch({
    title: "Congrats — You're Approved!",
    body: "Your seller application was approved. We're excited to have you on the platform — please use it responsibly.",
    type: 'seller',
    target: 'seller',
    targetId: userId,
    data: {
      type: 'seller_application_approved',
      showSellerTerms: 'true',
      forceTokenRefresh: 'true',
    },
  });
};

// data.type routes the frontend straight to the Become-a-Seller screen so
// the user can immediately submit a corrected application — see
// resolveNotificationTarget on the client for the actual routing.
export const notifySellerApplicationRejected = async (
  user: IUser,
  reason?: string,
): Promise<void> => {
  const body = reason
    ? `Your seller application was not approved. Reason: ${reason} You can submit another application any time.`
    : 'Your seller application was not approved. You can submit another application any time.';
  const userId = (user._id as { toString(): string }).toString();

  await dispatch({
    title: 'Seller Application Update',
    body,
    type: 'seller',
    target: 'user',
    targetId: userId,
    data: { type: 'seller_application_rejected', reason: reason ?? '' },
  });
};

export const notifyOrderReceived = async (order: IOrder): Promise<void> => {
  await dispatch({
    title: 'Order Received',
    body: `Order #${order.orderNumber} was marked received by the customer.`,
    type: 'order',
    target: 'seller',
    targetId: order.sellerId.toString(),
    data: { orderId: order._id.toString(), type: 'order_received' },
  });
};

// Daily reminder while an order sits in 'delivered' without the customer
// marking it 'received' — called from a cron job (see
// jobs/orderReceiptReminderJob.ts), which is responsible for throttling
// this to at most once per day per order so it never spams.
export const notifyOrderReceivedReminder = async (order: IOrder): Promise<void> => {
  await dispatch({
    title: 'Did your order arrive?',
    body: `Order #${order.orderNumber} was marked delivered. Please confirm you received it so your refund window stays accurate.`,
    type: 'order',
    target: 'user',
    targetId: order.userId.toString(),
    data: { orderId: order._id.toString(), type: 'order_delivered_reminder' },
  });
};

export const notifyLowStock = async (product: IProduct): Promise<void> => {
  const isOutOfStock = product.stock <= 0;
  const title = isOutOfStock ? 'Out of Stock' : 'Low Stock';
  const body = isOutOfStock
    ? `${product.name} is now out of stock.`
    : `${product.name} is running low — only ${product.stock} left.`;

  await dispatch({
    title,
    body,
    type: 'seller',
    target: 'seller',
    targetId: product.sellerId.toString(),
    data: {
      productId: product._id.toString(),
      type: 'low_stock',
      stock: String(product.stock),
    },
  });
};

// Fires to every admin when a product runs out of stock, distinct from
// notifyLowStock (which only tells the seller) — prompts admin to nudge the
// seller to restock or remove the listing before the 10-day auto-removal
// job (see jobs/productLifecycleJob.ts) deactivates it.
export const notifyAdminOutOfStock = async (product: IProduct): Promise<void> => {
  const title = 'Product Out of Stock';
  const body = `"${product.name}" is out of stock. Ask the seller to update stock or remove the listing.`;
  const data = { productId: product._id.toString(), type: 'product_out_of_stock' };

  const admins = await User.find({ role: 'admin', isDeleted: { $ne: true } })
    .select('_id')
    .lean();
  await Promise.all(
    admins.map((admin) =>
      dispatch({
        title,
        body,
        type: 'system',
        target: 'admin',
        targetId: admin._id.toString(),
        data,
      }),
    ),
  );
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
  navigateTo?: string,
): Promise<void> => {
  const filter = audience === 'all' ? {} : { role: audience };
  const users = await User.find({ ...filter, isDeleted: { $ne: true } })
    .select('_id role')
    .lean();
  const data: Record<string, string> = { type: 'broadcast' };
  if (navigateTo) data.navigateTo = navigateTo;

  await Promise.all(
    users.map((u) => {
      const targetId = (u._id as { toString(): string }).toString();
      return dispatch({ title, body, type, target: targetForRole(u.role), targetId, data });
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
      dispatch({ title, body, type: 'promotion', target: 'user', targetId: userId, data }),
    ),
  );
};

// Fired once on first email verification (registration) and once on Google
// first-sign-in — the true "account activated" moment, since register()
// alone only creates an unverified account. See authService.verifyEmail /
// authService.googleAuth.
//
// `pushDelayMs` (see WELCOME_PUSH_DELAY_MS in authService) delays only the
// push half of dispatch() — the in-app notification/badge shows up right
// away, so it's actually there the next time the recipient checks instead
// of silently missing for the whole delay window.
export const notifyWelcome = async (user: IUser, pushDelayMs = 0): Promise<void> => {
  const userId = (user._id as { toString(): string }).toString();
  await dispatch(
    {
      title: 'Welcome to SmartMart',
      body: `Hi ${user.firstName}, welcome to SmartMart! Start exploring products picked for you.`,
      type: 'system',
      // Registration always lands the account as role='customer' at this
      // exact moment (see authService's own note on this), but computing it
      // from the role rather than hardcoding 'user' keeps this consistent
      // with notifyWelcomeBack below, where the role genuinely can differ
      // by the time a dormant user logs back in.
      target: targetForRole(user.role),
      targetId: userId,
      data: { type: 'welcome' },
    },
    pushDelayMs,
  );
};

// Fired on login when the account has been dormant for a while (see
// WELCOME_BACK_DORMANCY_DAYS in authService) — not on every login, since
// that would just be noise for daily-active users.
export const notifyWelcomeBack = async (user: IUser, pushDelayMs = 0): Promise<void> => {
  const userId = (user._id as { toString(): string }).toString();
  await dispatch(
    {
      title: 'Welcome Back',
      body: `Good to see you again, ${user.firstName}! Check out what's new since your last visit.`,
      type: 'system',
      // A dormant returning user may well be a seller/admin by now even
      // though they weren't at signup — hardcoding 'user' here meant this
      // notification silently landed in a partition (see
      // notifications/services/notificationService.ts's own target-scoping
      // comment) that a seller's or admin's own notification screen never
      // queries, so it would never actually be seen.
      target: targetForRole(user.role),
      targetId: userId,
      data: { type: 'welcome_back' },
    },
    pushDelayMs,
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
  const categoryLabel = REPORT_CATEGORY_LABELS[report.category] ?? 'Report';
  const body = `A customer reported "${product.name}" for ${categoryLabel}. Reason: ${report.reason}`;

  await dispatch({
    title: 'Product Reported',
    body,
    type: 'report',
    target: 'seller',
    targetId: report.sellerId.toString(),
    data: {
      reportId: report._id.toString(),
      productId: report.productId.toString(),
      category: report.category,
      type: 'new_report',
    },
  });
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
    admins.map((admin) =>
      dispatch({
        title,
        body,
        type: 'report',
        target: 'admin',
        targetId: admin._id.toString(),
        data,
      }),
    ),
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
    admins.map((admin) =>
      dispatch({
        title,
        body,
        type: 'report',
        target: 'admin',
        targetId: admin._id.toString(),
        data,
      }),
    ),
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

  await dispatch({
    title: 'Warning: Reports Against Your Account',
    body,
    type: 'report',
    target: 'seller',
    targetId: sellerId,
    data: { type: 'seller_strike_warning', total: String(summary.total), sellerId },
  });
};

// Fired when Admin rejects a report as invalid/unfounded — distinct from
// notifyReportReply (a thread message) since this is a terminal status
// change with a required reason, and it also feeds the reporter's honor
// score (see utils/honorScore.ts).
export const notifyReportRejected = async (report: IReport, reason: string): Promise<void> => {
  await dispatch({
    title: 'Report Rejected',
    body: `Your report was reviewed and rejected. Reason: ${reason}`,
    type: 'report',
    target: 'user',
    targetId: report.reporterId.toString(),
    data: { reportId: report._id.toString(), type: 'report_rejected' },
  });
};

export const notifyReportReply = async (
  report: IReport,
  repliedBy: 'seller' | 'admin',
): Promise<void> => {
  const body =
    repliedBy === 'seller'
      ? 'The seller replied to your report.'
      : 'Our team replied to your report.';
  const reporterData = { reportId: report._id.toString(), type: 'report_reply' };

  await dispatch({
    title: 'Report Update',
    body,
    type: 'report',
    target: 'user',
    targetId: report.reporterId.toString(),
    data: reporterData,
  });

  // Keep the seller in the loop when admin posts into the thread too.
  if (repliedBy === 'admin') {
    await dispatch({
      title: 'Report Update',
      body: 'Our team replied to a report against one of your products.',
      type: 'report',
      target: 'seller',
      targetId: report.sellerId.toString(),
      data: reporterData,
    });
  }
};
