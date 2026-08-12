/**
 * Single source of truth for "which screen does this notification open."
 *
 * Previously there were three independent, drifting implementations of this
 * same type→screen mapping: the push-notification handler
 * (services/notification/firebaseMessaging.ts), the customer in-app list
 * (context/NotificationContext.tsx), and near-duplicate `resolveTarget()`
 * helpers inside SellerNotificationsScreen/AdminNotificationsScreen. All four
 * now call this one function instead, so a new notification type only ever
 * needs to be taught here once.
 *
 * `stack` tells the caller which navigator the screen lives in:
 * - 'root'   — navigate at the top-level stack (customer-facing screens)
 * - 'seller' — a screen inside the Seller stack
 * - 'admin'  — a screen inside the Admin stack
 *
 * Callers already inside the matching stack (e.g. SellerNotificationsScreen
 * navigating within the Seller stack) can navigate directly with
 * `screen`/`params` and ignore `stack`. Callers outside any stack (the push
 * handler, using the imperative RootNavigation ref) use `stack` to decide
 * whether to jump into 'Seller'/'Admin' first.
 */

export interface ResolvedNotificationTarget {
  stack: 'root' | 'seller' | 'admin';
  screen?: string;
  params?: Record<string, unknown>;
}

export interface ResolveOptions {
  /** Needed only to disambiguate types that exist for more than one role (currently just report_reply). */
  role?: string | null;
}

type NotificationData = Record<string, unknown> | undefined;

const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

// `navigateTo` on system/broadcast notifications (welcome, suspension,
// churn-offer, admin broadcast) travels through an FCM data payload — the
// backend's broadcast endpoint already validates it against this same set
// (adminValidators.ts), but this resolver has no way to know that for every
// call site that can populate it, so it re-validates here rather than
// trusting the string and handing it straight to navigate().
const ALLOWED_ROOT_NAVIGATE_TARGETS = new Set(['Main', 'BestSellers', 'Wishlist']);
const safeRootScreen = (v: unknown): string => {
  const s = str(v);
  return s && ALLOWED_ROOT_NAVIGATE_TARGETS.has(s) ? s : 'Main';
};

export const resolveNotificationTarget = (
  data: NotificationData,
  opts: ResolveOptions = {},
): ResolvedNotificationTarget | null => {
  if (!data) return null;
  const type = str(data.type);
  const orderId = str(data.orderId);
  const productId = str(data.productId);
  const reportId = str(data.reportId);
  const sellerId = str(data.sellerId);
  const userId = str(data.userId);
  if (!type) return null;

  switch (type) {
    // ---- Customer / root-level ----
    case 'order_placed':
    case 'order_shipped':
    case 'order_delivered':
    case 'order_cancelled':
    case 'refund':
      return orderId ? { stack: 'root', screen: 'OrderTracking', params: { orderId } } : null;
    // Reminder to confirm receipt — goes straight to My Orders with that
    // order's detail modal auto-opened (MyOrders already supports an
    // `orderId` param for this), rather than the Track Order timeline.
    case 'order_delivered_reminder':
      return orderId ? { stack: 'root', screen: 'MyOrders', params: { orderId } } : null;
    case 'report_reply':
      // Same event notifies both the reporter (customer) and, when admin
      // replied, the seller — the reporter side always lands here.
      if (opts.role === 'seller') {
        return reportId
          ? { stack: 'seller', screen: 'SellerReports', params: { reportId } }
          : { stack: 'seller', screen: 'SellerReports' };
      }
      return { stack: 'root', screen: 'MyReports', params: reportId ? { reportId } : undefined };
    case 'report_rejected':
      return { stack: 'root', screen: 'MyReports', params: reportId ? { reportId } : undefined };
    case 'seller_application_rejected':
      return { stack: 'root', screen: 'SellerApplication' };
    case 'seller_application_received':
      return { stack: 'root', screen: 'SellerApplication' };
    // seller_application_approved is handled specially by the caller
    // (needs a token/profile refresh before navigating) — not resolved here.
    case 'account_suspended':
    case 'suspension_lifted':
    case 'welcome':
    case 'welcome_back':
    case 'broadcast':
    case 'churn_offer':
      return { stack: 'root', screen: safeRootScreen(data.navigateTo) };

    // ---- Seller-level ----
    case 'new_order':
      return orderId
        ? { stack: 'seller', screen: 'SellerOrderDetails', params: { orderId } }
        : { stack: 'seller' };
    case 'order_cancelled_seller':
    case 'order_received':
      return orderId ? { stack: 'seller', screen: 'SellerOrderDetails', params: { orderId } } : null;
    case 'new_review':
    case 'low_stock':
      return productId ? { stack: 'seller', screen: 'EditProduct', params: { productId } } : null;
    case 'withdrawal_auto_filed':
    case 'withdrawal_reminder':
    case 'withdrawal':
      return { stack: 'seller', screen: 'Withdraw' };
    case 'seller_status':
    case 'seller_dashboard_suspended':
    case 'seller_dashboard_lifted':
      return { stack: 'seller', screen: 'ShopProfile' };
    case 'seller_strike_warning':
    case 'new_report':
      return { stack: 'seller', screen: 'SellerReports', params: reportId ? { reportId } : undefined };

    // ---- Admin-level ----
    case 'refund_request':
      return { stack: 'admin', screen: 'RefundRequests' };
    case 'withdrawal_request':
      return { stack: 'admin', screen: 'AdminWithdrawals' };
    case 'seller_application_new':
      return { stack: 'admin', screen: 'SellerApplications' };
    case 'report_suspend_consideration':
      return sellerId
        ? { stack: 'admin', screen: 'Users', params: { initialUserId: sellerId } }
        : { stack: 'admin', screen: 'Users' };
    case 'report_threshold':
      return { stack: 'admin', screen: 'AdminReports' };
    case 'product_out_of_stock':
      return { stack: 'admin', screen: 'AdminProducts' };
    default:
      return null;
  }
};
