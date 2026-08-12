import cron from 'node-cron';
import { Product } from '../models/Product';
import cloudinary from '../config/cloudinary';

const OUT_OF_STOCK_GRACE_DAYS = 10;

// Deactivates (never hard-deletes) any product that's been out of stock for
// 10+ days without the seller restocking it, and cleans up its Cloudinary
// images the same way accountCleanupJob does for purged sellers. Only ever
// sets status to 'inactive' — the same state a seller reaches by manually
// deactivating a listing — so this is fully reversible by the seller
// restocking and reactivating, never a destructive action.
export const runProductLifecycleTick = async (): Promise<void> => {
  const cutoff = new Date(Date.now() - OUT_OF_STOCK_GRACE_DAYS * 24 * 60 * 60 * 1000);

  const dueProducts = await Product.find({
    status: 'out_of_stock',
    outOfStockSince: { $lte: cutoff },
    isDeleted: { $ne: true },
  });

  for (const product of dueProducts) {
    try {
      // Re-check at execution time, not just at query time — guards against
      // a race where the seller restocked between the query running and
      // this iteration (the query itself is already `status: 'out_of_stock'`
      // scoped, but stock could have changed without status catching up yet
      // if this tick overlaps a very recent manual edit).
      if (product.stock > 0) continue;

      for (const image of product.images) {
        try {
          await cloudinary.uploader.destroy(image.publicId);
        } catch (err) {
          console.error(
            `productLifecycleJob: failed to delete Cloudinary image ${image.publicId} for product ${product._id}`,
            err,
          );
        }
      }

      product.images = [];
      product.status = 'inactive';
      product.outOfStockSince = null;
      await product.save();

      console.log(
        `productLifecycleJob: deactivated product ${product._id} (out of stock ${OUT_OF_STOCK_GRACE_DAYS}+ days)`,
      );
    } catch (err) {
      console.error(`productLifecycleJob: failed to process product ${product._id}`, err);
    }
  }
};

let started = false;

// Runs daily. Same invocation guard as accountCleanupJob.startCronJobs — must
// only be called explicitly from index.ts after connectDB() succeeds, never
// at module-eval time (this module is transitively imported by every test
// file via supertest(app), and a live cron timer would leak into test runs).
export const startProductLifecycleCron = (): void => {
  if (started) return;
  started = true;
  cron.schedule('30 2 * * *', () => {
    runProductLifecycleTick().catch((err) => {
      console.error('productLifecycleJob: tick failed', err);
    });
  });
};
