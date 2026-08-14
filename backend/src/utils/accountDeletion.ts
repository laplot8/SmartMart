import { IUser } from '../models/User';
import { Product } from '../models/Product';
import { sendEmail } from './email';
import { renderEmailHtml } from './emailTemplate';

const GRACE_PERIOD_DAYS: Record<'admin' | 'self', number> = { admin: 5, self: 2 };
const SHOP_DELETION_GRACE_PERIOD_DAYS = GRACE_PERIOD_DAYS.self;

type DeletableUser = IUser & { save: () => Promise<unknown> };

const hideSellerProducts = async (sellerId: string): Promise<void> => {
  await Product.updateMany({ sellerId }, { hiddenByAccountAction: true });
};

const unhideSellerProducts = async (sellerId: string): Promise<void> => {
  await Product.updateMany(
    { sellerId, hiddenByAccountAction: true },
    { hiddenByAccountAction: false },
  );
};

// Soft-delete only — the User row and every Review referencing it are kept
// forever. Their Products/images are purged by accountCleanupJob once
// purgeAt passes, not here; this just starts the grace-period clock and
// (for a seller) hides their storefront immediately rather than leaving it
// live and orderable for the whole grace period.
export const softDeleteUser = async (
  user: DeletableUser,
  initiator: 'admin' | 'self',
  reason?: string,
): Promise<void> => {
  const now = new Date();
  user.isDeleted = true;
  user.deletedAt = now;
  user.deletionInitiator = initiator;
  user.deletionReason = reason;
  user.purgeAt = new Date(now.getTime() + GRACE_PERIOD_DAYS[initiator] * 24 * 60 * 60 * 1000);
  await user.save();

  if (user.role === 'seller') {
    await hideSellerProducts((user._id as { toString(): string }).toString());
  }
};

// "Shop only" deletion — the person keeps their login/customer account;
// only their seller-ness is on a grace-period countdown. Products are
// hidden immediately (same flag/behavior as a full deletion or a dashboard
// suspension) so the storefront doesn't stay live for the whole window.
export const requestSellerShopDeletion = async (
  user: DeletableUser,
  reason: string,
): Promise<void> => {
  const now = new Date();
  const userId = (user._id as { toString(): string }).toString();
  user.sellerDeletion = {
    active: true,
    reason,
    requestedAt: now,
    purgeAt: new Date(now.getTime() + SHOP_DELETION_GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000),
  };
  await user.save();
  await hideSellerProducts(userId);
};

// Reverses either kind of pending deletion — nothing is actually destroyed
// until the grace period's purgeAt passes, so recovery is just clearing the
// pending flags and unhiding products; nothing else was ever touched.
export const recoverDeletion = async (user: DeletableUser): Promise<void> => {
  const userId = (user._id as { toString(): string }).toString();
  const wasSeller = user.role === 'seller';

  if (user.isDeleted) {
    user.isDeleted = false;
    user.deletedAt = undefined;
    user.purgeAt = undefined;
    user.deletionInitiator = undefined;
    user.deletionReason = undefined;
  }

  if (user.sellerDeletion?.active) {
    user.sellerDeletion = undefined;
  }

  await user.save();

  if (wasSeller) {
    await unhideSellerProducts(userId);
  }

  await sendEmail({
    to: user.originalEmail || user.email,
    subject: 'Your SmartMart account has been recovered',
    body: `Hi ${user.firstName},\n\nYour account has been recovered per your request — the scheduled deletion has been cancelled and you now have full access again.\n\nIf you didn't request this, please contact support immediately.\n\n— SmartMart Team`,
    html: renderEmailHtml({
      heading: 'Your account has been recovered',
      paragraphs: [
        `Hi ${user.firstName},`,
        'Your account has been recovered per your request — the scheduled deletion has been cancelled and you now have full access again.',
        "If you didn't request this, please contact support immediately.",
      ],
    }),
  });
};
