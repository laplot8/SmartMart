import { Types } from 'mongoose';
import { IUser, User } from '../models/User';
import { Product } from '../models/Product';
import * as sellerRepository from '../modules/seller/repositories/sellerRepository';
import { computeAvailableBalance } from '../modules/seller/services/sellerService';
import {
  notifyAccountSuspended,
  notifySuspensionLifted,
  notifyAdminWithdrawalRequest,
  notifyWithdrawalAutoFiled,
  notifyPendingWithdrawalReminder,
  notifySellerDashboardSuspended,
  notifySellerDashboardLifted,
} from '../services/notificationService';
import {
  sendAccountSuspendedEmail,
  sendSuspensionLiftedEmail,
  sendSellerDashboardSuspendedEmail,
  sendSellerDashboardLiftedEmail,
} from './accountEmails';

type SuspendableUser = IUser & { save: () => Promise<unknown> };

// Shared by the login block (rejects a login attempt outright) and the
// authenticate middleware (force-logs-out an already-open session) so both
// surfaces show the exact same "X days left / reason / contact support"
// wording instead of drifting apart over time. `isRepeat` is only ever
// passed `true` from applySuspension's own suspend-time email — the
// login-rejection call sites below leave it `false`, since "suspended
// again" would read oddly on a message shown repeatedly for the whole
// suspension window rather than once at the moment it started.
export const buildSuspensionMessage = (
  suspension: {
    endsAt: Date | string;
    reason?: string;
  },
  isRepeat = false,
): string => {
  const endsAt = new Date(suspension.endsAt);
  const daysLeft = Math.max(1, Math.ceil((endsAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000)));
  const reasonText = suspension.reason ? ` Reason: ${suspension.reason}.` : '';
  const repeatText = isRepeat ? ' once again' : '';
  return `Your account has been suspended${repeatText} for ${daysLeft} more day${daysLeft === 1 ? '' : 's'} (until ${endsAt.toLocaleDateString()}).${reasonText} Please contact support if you believe this is a mistake.`;
};

// "Generous" handling on suspend: a pending withdrawal just gets a reminder;
// an untouched available balance gets auto-filed as a withdrawal request so
// the seller isn't left waiting on their own money while suspended. Neither
// path actually moves money — this codebase has no payment gateway, every
// withdrawal (auto-filed or not) still needs a human to process it.
const handleWithdrawalGenerosity = async (sellerId: string): Promise<void> => {
  const pending = await sellerRepository.findPendingWithdrawal(sellerId);
  if (pending) {
    await notifyPendingWithdrawalReminder(
      pending as unknown as Parameters<typeof notifyPendingWithdrawalReminder>[0],
    );
    return;
  }

  const { availableBalance } = await computeAvailableBalance(sellerId);
  if (availableBalance <= 0) return;

  const withdrawal = await sellerRepository.createWithdrawal({
    sellerId: new Types.ObjectId(sellerId),
    amount: availableBalance,
    status: 'pending',
  });

  await Promise.all([
    notifyWithdrawalAutoFiled(withdrawal),
    notifyAdminWithdrawalRequest(withdrawal),
  ]);
};

export const applySuspension = async (
  user: SuspendableUser,
  durationDays: number,
  reason?: string,
): Promise<void> => {
  const now = new Date();
  const endsAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
  // Read before incrementing: true only from this account's 2nd+ suspension
  // ever, so the suspend-time email/notification can say "again" instead of
  // implying it's their first.
  const isRepeat = (user.suspensionCount ?? 0) > 0;
  user.suspension = { active: true, startedAt: now, endsAt, reason };
  user.suspensionCount = (user.suspensionCount ?? 0) + 1;
  await user.save();

  const userId = (user._id as { toString(): string }).toString();

  if (user.role === 'seller') {
    // Hides the storefront/listings immediately — never touches each
    // product's own `status`, so un-suspending can restore exactly what
    // was visible before without clobbering the seller's own choices.
    await Product.updateMany({ sellerId: userId }, { hiddenByAccountAction: true });
    await handleWithdrawalGenerosity(userId);
  }

  await notifyAccountSuspended(user, endsAt, reason, isRepeat);
  await sendAccountSuspendedEmail(user, buildSuspensionMessage({ endsAt, reason }, isRepeat));
};

export const liftSuspension = async (
  user: SuspendableUser,
  options: { notify?: boolean } = {},
): Promise<void> => {
  if (!user.suspension?.active) return;
  user.suspension.active = false;
  await user.save();

  const userId = (user._id as { toString(): string }).toString();
  if (user.role === 'seller') {
    await Product.updateMany(
      { sellerId: userId, hiddenByAccountAction: true },
      { hiddenByAccountAction: false },
    );
  }

  if (options.notify !== false) {
    await notifySuspensionLifted(user);
    await sendSuspensionLiftedEmail(user);
  }
};

// Locks the seller dashboard's product-management side (enforced in
// sellerService's assertNotSuspended) and hides the storefront — but
// deliberately does not touch `suspension`, `status`, or order/withdrawal
// access, so the person keeps logging in, shopping as a customer, and
// wrapping up orders/withdrawals already in flight while store management
// is on hold.
export const applySellerSuspension = async (
  user: SuspendableUser,
  reason?: string,
  reportId?: Types.ObjectId,
): Promise<void> => {
  user.sellerSuspension = { active: true, startedAt: new Date(), reason, reportId };
  await user.save();

  const userId = (user._id as { toString(): string }).toString();
  await Product.updateMany({ sellerId: userId }, { hiddenByAccountAction: true });

  await notifySellerDashboardSuspended(user, reason);
  await sendSellerDashboardSuspendedEmail(user, reason);
};

export const liftSellerSuspension = async (user: SuspendableUser): Promise<void> => {
  if (!user.sellerSuspension?.active) return;
  user.sellerSuspension.active = false;
  await user.save();

  const userId = (user._id as { toString(): string }).toString();
  await Product.updateMany(
    { sellerId: userId, hiddenByAccountAction: true },
    { hiddenByAccountAction: false },
  );

  await notifySellerDashboardLifted(user);
  await sendSellerDashboardLiftedEmail(user);
};

// Called from the cron tick — a purely lazy per-request check would leave
// every other customer's browse/search view stale for a seller nobody
// happens to touch after their suspension ends.
export const liftExpiredSuspensions = async (): Promise<void> => {
  const now = new Date();
  const users = await User.find({ 'suspension.active': true, 'suspension.endsAt': { $lte: now } });

  for (const user of users) {
    try {
      await liftSuspension(user);
    } catch (err) {
      console.error(`suspensionService: failed to lift expired suspension for ${user._id}`, err);
    }
  }
};
