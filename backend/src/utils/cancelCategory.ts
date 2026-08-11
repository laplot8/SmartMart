import { CancelCategory } from '../models/Order';

// Mirrors frontend/src/features/orders/screens/CancelOrderScreen.tsx's
// CANCEL_REASONS labels — kept in sync manually since the two codebases
// don't share types, but the `value`s are validated against the same enum
// on both ends (cancelOrderSchema).
const CANCEL_CATEGORY_LABELS: Record<CancelCategory, string> = {
  changed_mind: 'Changed my mind',
  found_better_price: 'Found a better price elsewhere',
  ordered_by_mistake: 'Ordered by mistake',
  shipping_too_slow: 'Delivery is taking too long',
  other: 'Other',
};

export const cancelCategoryLabel = (category?: CancelCategory | null): string =>
  category ? (CANCEL_CATEGORY_LABELS[category] ?? category) : 'Other';
