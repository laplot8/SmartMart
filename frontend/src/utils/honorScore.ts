import { HonorScoreReason } from '../features/auth/api/authApi';

// Bands mirror the thresholds Admin sees on the same score in Manage Users,
// so a customer/seller and an admin looking at the same number always read
// the same "temperature" from it.
export const honorScoreBand = (score: number): { label: string; color: string } => {
  if (score >= 85) return { label: 'Good standing', color: '#16A34A' };
  if (score >= 60) return { label: 'Fair standing', color: '#D68910' };
  return { label: 'Needs attention', color: '#EF4444' };
};

interface ReasonCopy {
  label: string;
  icon: string;
}

// Mirrors backend/src/utils/honorScore.ts's reasons 1:1 — every value that
// can appear in a HonorScoreEvent.reason needs an entry here.
export const HONOR_SCORE_REASON_COPY: Record<HonorScoreReason, ReasonCopy> = {
  order_cancelled: { label: 'Order Cancelled', icon: 'close-circle-outline' },
  report_rejected: { label: 'Report Rejected', icon: 'flag-outline' },
  clean_order_streak: { label: 'Order Completed Cleanly', icon: 'checkmark-circle-outline' },
  admin_adjustment: { label: 'Adjusted by SmartMart', icon: 'shield-checkmark-outline' },
  time_recovery: { label: 'Gradual Recovery', icon: 'trending-up-outline' },
};

export const getHonorScoreReasonCopy = (reason: HonorScoreReason): ReasonCopy =>
  HONOR_SCORE_REASON_COPY[reason] ?? { label: 'Score Updated', icon: 'information-circle-outline' };
