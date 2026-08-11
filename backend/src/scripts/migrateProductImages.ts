import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db';

// Product.images was migrated from string[] to {url, publicId}[] (to allow
// Cloudinary cleanup on delete), but that only changed the schema going
// forward — products created before the change still have raw string URLs
// stored in Mongo. This converts them in place, deriving publicId from the
// URL itself (Cloudinary URLs are .../upload/v<version>/<public_id>.<ext>).
// Uses the raw driver collection, not the Product model, to avoid Mongoose
// trying to cast the old string data through the new subdocument schema.

const extractPublicId = (url: string): string => {
  const match = url.match(/\/upload\/(?:v\d+\/)?(.+)\.\w+(?:\?.*)?$/);
  return match ? match[1] : '';
};

const run = async (): Promise<void> => {
  await connectDB();
  const db = mongoose.connection.db;
  if (!db) throw new Error('No database connection');
  const collection = db.collection('products');

  const products = await collection.find({}).toArray();
  let migrated = 0;
  let skipped = 0;

  for (const product of products) {
    const images = product.images;
    if (!Array.isArray(images) || images.length === 0) {
      skipped += 1;
      continue;
    }
    const alreadyMigrated = images.every(
      (img) => img && typeof img === 'object' && 'url' in img,
    );
    if (alreadyMigrated) {
      skipped += 1;
      continue;
    }

    const newImages = images
      .filter((img) => typeof img === 'string')
      .map((url: string) => ({ url, publicId: extractPublicId(url) }));

    await collection.updateOne({ _id: product._id }, { $set: { images: newImages } });
    migrated += 1;
    console.log(`Migrated "${product.name ?? product._id}": ${newImages.length} image(s)`);
  }

  console.log(`\nDone. Migrated: ${migrated}, skipped (already ok / empty): ${skipped}`);
  await mongoose.disconnect();
  process.exit(0);
};

run().catch((error) => {
  console.error('Migration failed:', error);
  process.exit(1);
});
