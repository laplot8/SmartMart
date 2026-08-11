import cron from 'node-cron';
import { User } from '../models/User';
import { Product } from '../models/Product';
import cloudinary from '../config/cloudinary';
import { liftExpiredSuspensions } from '../utils/suspensionService';

// Hard-tombstones every product a seller owns: Cloudinary images destroyed,
// stock zeroed, isDeleted set. Shared by both purge paths below (full
// account deletion and shop-only deletion) since the product side of the
// cleanup is identical either way.
const purgeSellerProducts = async (sellerId: unknown): Promise<number> => {
  const products = await Product.find({ sellerId, isDeleted: { $ne: true } });

  for (const product of products) {
    for (const image of product.images) {
      try {
        await cloudinary.uploader.destroy(image.publicId);
      } catch (err) {
        console.error(
          `accountCleanupJob: failed to delete Cloudinary image ${image.publicId} for product ${product._id}`,
          err,
        );
      }
    }
    product.images = [];
    product.stock = 0;
    product.isDeleted = true;
    await product.save();
  }

  return products.length;
};

// Purges soft-deleted accounts whose grace period has passed. Only the
// seller's Products (images + stock) are actually removed — the User row
// itself, and every Review referencing it, are kept forever so reviews stay
// publicly reachable and the account's core identity survives for audit.
const purgeExpiredDeletions = async (): Promise<void> => {
  const now = new Date();
  const dueUsers = await User.find({
    isDeleted: true,
    purgeAt: { $lte: now },
    purgedAt: { $exists: false },
  });

  for (const user of dueUsers) {
    try {
      const productCount = await purgeSellerProducts(user._id);

      user.originalEmail = user.originalEmail || user.email;
      user.email = `deleted-${user._id}@smartmart.invalid`;
      user.purgedAt = now;
      await user.save();

      console.log(
        `accountCleanupJob: purged account ${user._id} (${productCount} product(s) tombstoned)`,
      );
    } catch (err) {
      console.error(`accountCleanupJob: failed to purge account ${user._id}`, err);
    }
  }
};

// Purges "shop only" deletions whose grace period has passed — the User row
// is never touched beyond demoting it back to a plain customer (email/login
// were never affected during the grace period, unlike a full deletion).
const purgeExpiredShopDeletions = async (): Promise<void> => {
  const now = new Date();
  const dueUsers = await User.find({
    'sellerDeletion.active': true,
    'sellerDeletion.purgeAt': { $lte: now },
  });

  for (const user of dueUsers) {
    try {
      const productCount = await purgeSellerProducts(user._id);

      user.role = 'customer';
      user.shopProfile = undefined;
      user.sellerDeletion = undefined;
      await user.save();

      console.log(
        `accountCleanupJob: purged shop for user ${user._id} (${productCount} product(s) tombstoned)`,
      );
    } catch (err) {
      console.error(`accountCleanupJob: failed to purge shop for user ${user._id}`, err);
    }
  }
};

export const runAccountCleanupTick = async (): Promise<void> => {
  await purgeExpiredDeletions();
  await purgeExpiredShopDeletions();
  await liftExpiredSuspensions();
};

let started = false;

// Runs hourly. Must only ever be invoked explicitly from index.ts's start()
// after connectDB() succeeds — never at module-eval time, since app.ts (and
// therefore this module, if imported transitively) is imported directly by
// every test file via supertest(app); registering a live cron timer at
// import time would leak into every test run.
export const startCronJobs = (): void => {
  if (started) return;
  started = true;
  cron.schedule('0 * * * *', () => {
    runAccountCleanupTick().catch((err) => {
      console.error('accountCleanupJob: tick failed', err);
    });
  });
};
