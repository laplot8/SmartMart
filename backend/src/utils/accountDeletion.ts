import { IUser } from '../models/User';

const GRACE_PERIOD_DAYS: Record<'admin' | 'self', number> = { admin: 5, self: 2 };

// Soft-delete only — the User row and every Review referencing it are kept
// forever. Their Products/images are purged by accountCleanupJob once
// purgeAt passes, not here; this just starts the grace-period clock.
export const softDeleteUser = async (
  user: IUser & { save: () => Promise<unknown> },
  initiator: 'admin' | 'self',
): Promise<void> => {
  const now = new Date();
  user.isDeleted = true;
  user.deletedAt = now;
  user.deletionInitiator = initiator;
  user.purgeAt = new Date(now.getTime() + GRACE_PERIOD_DAYS[initiator] * 24 * 60 * 60 * 1000);
  await user.save();
};
