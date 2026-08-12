import cron from 'node-cron';
import { Order } from '../models/Order';
import { notifyOrderReceivedReminder } from '../services/notificationService';

// A seller marking an order 'delivered' doesn't guarantee the customer
// actually confirms receipt — this nudges them daily (never more often)
// until they do, since `received` is what closes out the refund-window
// clock and lets the seller's earnings become withdrawable.
const REMINDER_START_DELAY_HOURS = 24;
const REMINDER_INTERVAL_HOURS = 24;

export const runOrderReceiptReminderTick = async (): Promise<void> => {
  const now = Date.now();
  const deliveredCutoff = new Date(now - REMINDER_START_DELAY_HOURS * 60 * 60 * 1000);
  const reminderCutoff = new Date(now - REMINDER_INTERVAL_HOURS * 60 * 60 * 1000);

  const dueOrders = await Order.find({
    status: 'delivered',
    deliveredAt: { $lte: deliveredCutoff },
    $or: [
      { lastReceivedReminderAt: { $exists: false } },
      { lastReceivedReminderAt: { $lte: reminderCutoff } },
    ],
  });

  for (const order of dueOrders) {
    try {
      await notifyOrderReceivedReminder(order);
      order.lastReceivedReminderAt = new Date();
      await order.save();
    } catch (err) {
      console.error(`orderReceiptReminderJob: failed to remind for order ${order._id}`, err);
    }
  }
};

let started = false;

// Runs daily. Same invocation guard as the other jobs — must only be called
// explicitly from index.ts after connectDB() succeeds, never at module-eval
// time (this module is transitively imported by every test file via
// supertest(app), and a live cron timer would leak into test runs).
export const startOrderReceiptReminderCron = (): void => {
  if (started) return;
  started = true;
  cron.schedule('0 10 * * *', () => {
    runOrderReceiptReminderTick().catch((err) => {
      console.error('orderReceiptReminderJob: tick failed', err);
    });
  });
};
