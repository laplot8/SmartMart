import { NotificationType, NotificationTarget } from '../models/Notification';
import { IOrder } from '../models/Order';
import { sendPushNotification, initializeFirebase } from './fcm';
import {
  createNotification as createNotificationDoc,
  findUserFcmTokens,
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
    if (!user || !user.fcmTokens?.length) return;
    await sendPushNotification(user.fcmTokens, title, body, data);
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

export const notifyRefundStatusChange = async (
  order: IOrder,
  statusLabel: string,
): Promise<void> => {
  const title = 'Refund Update';
  const body = `Order #${order.orderNumber}: Refund ${statusLabel}.`;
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

  await createNotification({
    title,
    body,
    type: 'refund',
    target: 'admin',
    targetId: 'all',
    data,
  });
};
