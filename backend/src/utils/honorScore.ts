import { User, IUser } from '../models/User';
import { HonorScoreEvent, HonorScoreEventReason } from '../models/HonorScoreEvent';
import { Order } from '../models/Order';

export const HONOR_SCORE_MIN = 0;
export const HONOR_SCORE_MAX = 100;
export const HONOR_SCORE_DEFAULT = 100;

const CANCELLATION_LOOKBACK_DAYS = 30;

// Escalating, not flat — a single cancellation is normal shopper behavior
// and barely dents the score; a pattern of repeated cancellations in a
// short window is what actually indicates bad-faith use of the platform.
const CANCELLATION_PENALTY_TIERS = [-2, -4, -6, -10] as const;

// A confirmed bad-faith report is a bigger integrity violation than an
// order cancellation (it can waste a seller's time and trigger unwarranted
// scrutiny), so it costs more.
const REPORT_REJECTED_PENALTY = -8;

// Small, capped-by-ceiling reward for continued good-standing activity —
// keeps the score from being purely punitive. Only applied while the user
// is below the max, so it can never inflate past 100 or offset a fresh
// penalty in the same tick.
const CLEAN_ORDER_REWARD = 1;

const clamp = (score: number): number =>
  Math.max(HONOR_SCORE_MIN, Math.min(HONOR_SCORE_MAX, score));

interface ApplyDeltaOptions {
  note?: string;
  relatedId?: string;
}

// Core primitive every other function in this file goes through — clamps,
// persists on the User doc, and writes an audit event in the same pass so
// the admin-facing history (see modules/admin honor-score endpoints) is
// always in sync with the live score.
export const applyHonorScoreDelta = async (
  userId: string,
  delta: number,
  reason: HonorScoreEventReason,
  opts: ApplyDeltaOptions = {},
): Promise<number> => {
  const user = await User.findById(userId).select('honorScore');
  if (!user) return HONOR_SCORE_DEFAULT;

  const before = user.honorScore ?? HONOR_SCORE_DEFAULT;
  const after = clamp(before + delta);
  if (after === before) return after;

  user.honorScore = after;
  await user.save();

  await HonorScoreEvent.create({
    userId,
    delta: after - before,
    scoreAfter: after,
    reason,
    note: opts.note,
    relatedId: opts.relatedId,
  });

  return after;
};

// Called from orderService.cancelOrder right after a customer cancels — the
// penalty tier is based on how many *other* cancellations this same
// customer has racked up in the trailing 30 days, so a one-off cancellation
// barely registers but a pattern escalates quickly.
export const penalizeOrderCancellation = async (
  userId: string,
  orderId: string,
): Promise<void> => {
  const since = new Date(Date.now() - CANCELLATION_LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
  const priorCancellations = await Order.countDocuments({
    userId,
    status: 'cancelled',
    _id: { $ne: orderId },
    updatedAt: { $gte: since },
  });

  const tier = Math.min(priorCancellations, CANCELLATION_PENALTY_TIERS.length - 1);
  const delta = CANCELLATION_PENALTY_TIERS[tier];

  await applyHonorScoreDelta(userId, delta, 'order_cancelled', {
    relatedId: orderId,
    note: `Cancellation #${priorCancellations + 1} in the last ${CANCELLATION_LOOKBACK_DAYS} days`,
  });
};

// Called when Admin rejects a report as invalid/unfounded (see
// modules/admin reportService.rejectReport) — the reporter, not the seller,
// takes the hit.
export const penalizeRejectedReport = async (
  reporterId: string,
  reportId: string,
): Promise<void> => {
  await applyHonorScoreDelta(reporterId, REPORT_REJECTED_PENALTY, 'report_rejected', {
    relatedId: reportId,
    note: 'Report reviewed and rejected as invalid',
  });
};

// Called from orderService.markOrderReceived — a small, ceiling-capped
// reward for completing an order cleanly (no cancellation, still counted as
// "clean" even if a refund is requested later — that's a separate, lawful
// flow, not a trust signal by itself).
export const rewardCleanOrderCompletion = async (
  userId: string,
  orderId: string,
): Promise<void> => {
  const user = await User.findById(userId).select('honorScore');
  if (!user || (user.honorScore ?? HONOR_SCORE_DEFAULT) >= HONOR_SCORE_MAX) return;

  await applyHonorScoreDelta(userId, CLEAN_ORDER_REWARD, 'clean_order_streak', {
    relatedId: orderId,
    note: 'Order completed without cancellation',
  });
};

export const getHonorScoreHistory = async (userId: string, limit = 50) => {
  return HonorScoreEvent.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean();
};

export const getHonorScore = (user: Pick<IUser, 'honorScore'>): number =>
  user.honorScore ?? HONOR_SCORE_DEFAULT;
