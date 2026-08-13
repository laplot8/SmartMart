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

interface ApplyDeltaOptions {
  note?: string;
  relatedId?: string;
}

// Core primitive every other function in this file goes through — clamps,
// persists on the User doc, and writes an audit event in the same pass so
// the admin-facing history (see modules/admin honor-score endpoints) is
// always in sync with the live score.
//
// The write itself is a single atomic aggregation-pipeline update (compute
// clamp(currentScore + delta) and set it, in one round trip) rather than a
// read-then-save — this can have several independent callers landing for
// the same user close together (a completion reward, a cancellation
// penalty, the recovery cron), and a plain findById+save would let one
// silently clobber another's delta under real concurrency. The `before`
// read below is best-effort and only feeds the audit event's displayed
// delta/skip-decision, never the persisted score itself, so it can't
// desync the actual number even in the rare case where another write
// lands in between.
export const applyHonorScoreDelta = async (
  userId: string,
  delta: number,
  reason: HonorScoreEventReason,
  opts: ApplyDeltaOptions = {},
): Promise<number> => {
  const before =
    (await User.findById(userId).select('honorScore').lean())?.honorScore ?? HONOR_SCORE_DEFAULT;

  const updated = await User.findByIdAndUpdate(
    userId,
    [
      {
        $set: {
          honorScore: {
            $min: [
              HONOR_SCORE_MAX,
              {
                $max: [
                  HONOR_SCORE_MIN,
                  { $add: [{ $ifNull: ['$honorScore', HONOR_SCORE_DEFAULT] }, delta] },
                ],
              },
            ],
          },
        },
      },
    ],
    { new: true },
  ).select('honorScore');
  if (!updated) return HONOR_SCORE_DEFAULT;

  const after = updated.honorScore ?? HONOR_SCORE_DEFAULT;
  if (after === before) return after;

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

// Shared by both cancellation penalty entry points below — only the field
// used to scope "how many cancellations has this actor racked up" differs
// (a customer's own placed orders vs. a seller's own fulfilled orders).
const applyCancellationPenalty = async (
  actorId: string,
  orderId: string,
  matchField: 'userId' | 'sellerId',
  noteLabel: string,
): Promise<void> => {
  const since = new Date(Date.now() - CANCELLATION_LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
  const priorCancellations = await Order.countDocuments({
    [matchField]: actorId,
    status: 'cancelled',
    _id: { $ne: orderId },
    updatedAt: { $gte: since },
  });

  const tier = Math.min(priorCancellations, CANCELLATION_PENALTY_TIERS.length - 1);
  const delta = CANCELLATION_PENALTY_TIERS[tier];

  await applyHonorScoreDelta(actorId, delta, 'order_cancelled', {
    relatedId: orderId,
    note: `${noteLabel} — cancellation #${priorCancellations + 1} in the last ${CANCELLATION_LOOKBACK_DAYS} days`,
  });
};

// Called from orderService.cancelOrder right after a customer cancels — the
// penalty tier is based on how many *other* orders this same customer has
// cancelled in the trailing 30 days, so a one-off cancellation barely
// registers but a pattern escalates quickly.
export const penalizeOrderCancellation = async (userId: string, orderId: string): Promise<void> => {
  await applyCancellationPenalty(userId, orderId, 'userId', 'Cancelled order');
};

// Called from sellerService.updateOrderStatus when a seller cancels an
// order themselves — same escalating logic and the same shared honorScore
// field, just scoped to the seller's own fulfilment history instead of a
// customer's purchase history. A seller who repeatedly cancels orders they
// can't fulfil is exactly as much of a trust problem as a customer who
// repeatedly backs out of purchases.
export const penalizeSellerOrderCancellation = async (
  sellerId: string,
  orderId: string,
): Promise<void> => {
  await applyCancellationPenalty(sellerId, orderId, 'sellerId', 'Cancelled order as seller');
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

// Nobody stays penalized forever just because they never place another
// order — a score that can only ever go up via new activity would trap an
// inactive account below 100 indefinitely. Instead, any account sitting
// below the max quietly recovers a little every RECOVERY_INTERVAL_DAYS, as
// long as nothing new (a fresh penalty *or* a previous recovery) has
// happened more recently than that — so a repeat offender's clock keeps
// resetting, while someone who just went quiet after one slip-up climbs
// back out gradually instead of being stuck.
export const RECOVERY_INTERVAL_DAYS = 14;
const RECOVERY_AMOUNT = 3;

export const runHonorScoreRecoveryTick = async (): Promise<void> => {
  const cutoff = new Date(Date.now() - RECOVERY_INTERVAL_DAYS * 24 * 60 * 60 * 1000);

  const candidates = await User.find({ honorScore: { $lt: HONOR_SCORE_MAX } })
    .select('_id')
    .lean();

  for (const candidate of candidates) {
    const userId = String(candidate._id);
    try {
      const lastEvent = await HonorScoreEvent.findOne({ userId })
        .sort({ createdAt: -1 })
        .select('createdAt')
        .lean();

      // A score below the max always has at least one prior event (it's the
      // only way the score could have moved away from the default), but
      // guard defensively rather than assume it.
      if (lastEvent && lastEvent.createdAt > cutoff) continue;

      await applyHonorScoreDelta(userId, RECOVERY_AMOUNT, 'time_recovery', {
        note: `Gradual recovery after ${RECOVERY_INTERVAL_DAYS} days of good standing`,
      });
    } catch (err) {
      console.error(`honorScoreRecoveryJob: failed to recover user ${userId}`, err);
    }
  }
};
