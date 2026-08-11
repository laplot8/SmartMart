import { RefundCategory } from '../models/Order';

// Mirrors frontend/src/features/orders/screens/RefundRequestScreen.tsx's
// REFUND_REASONS labels — kept in sync manually since the two codebases
// don't share types, but the `value`s are validated against the same enum
// on both ends (requestRefundSchema).
const REFUND_CATEGORY_LABELS: Record<RefundCategory, string> = {
  damaged: 'Item damaged or defective',
  wrong_item: 'Wrong item received',
  not_as_described: 'Item not as described',
  missing_parts: 'Missing parts or accessories',
  quality: 'Quality not as expected',
  late_delivery: 'Delivered late / never arrived',
  other: 'Other',
};

export const refundCategoryLabel = (category?: RefundCategory | null): string =>
  category ? (REFUND_CATEGORY_LABELS[category] ?? category) : 'Other';
