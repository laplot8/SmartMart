// Canonical Order.status -> display label map, shared by every screen that
// shows a status breakdown (seller dashboard/analytics, admin analytics).
// Single source of truth so a status never reads differently across
// screens — see backend/src/models/Order.ts's OrderStatus union for the
// full set of values this must stay in sync with.
const ORDER_STATUS_LABELS: Record<string, string> = {
  placed: 'Order Placed',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  received: 'Received',
  cancelled: 'Cancelled',
};

export const mapOrderStatus = (status: string): string => ORDER_STATUS_LABELS[status] ?? status;
