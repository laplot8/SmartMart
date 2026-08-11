import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { connectDB } from '../config/db';
import cloudinary from '../config/cloudinary';
import { Banner } from '../models/Banner';

const ASSETS_DIR = path.resolve(__dirname, '../../../frontend/assets/images');
const BANNER_FILES = [
  'banner-1.png',
  'banner-2.png',
  'banner-3.png',
  'banner-4.png',
  'banner-5.png',
];

const seedBanners = async (): Promise<void> => {
  let created = 0;
  let skipped = 0;

  for (const [index, filename] of BANNER_FILES.entries()) {
    // Deterministic public_id makes this idempotent — re-running the script
    // skips banners already uploaded instead of creating duplicates.
    const publicId = `smartmart/banners/banner-seed-${index + 1}`;
    const existing = await Banner.findOne({ publicId });
    if (existing) {
      console.log(`Skipping ${filename} (already uploaded as ${publicId}).`);
      skipped += 1;
      continue;
    }

    const filePath = path.join(ASSETS_DIR, filename);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Image not found: ${filePath}`);
    }

    const result = await cloudinary.uploader.upload(filePath, {
      resource_type: 'image',
      public_id: `banner-seed-${index + 1}`,
      folder: 'smartmart/banners',
      overwrite: true,
    });

    await Banner.create({ imageUrl: result.secure_url, publicId: result.public_id });
    console.log(`Uploaded ${filename} -> ${result.secure_url}`);
    created += 1;
  }

  console.log(`\nBanners: ${created} created, ${skipped} skipped (already existed).`);
};

const run = async (): Promise<void> => {
  await connectDB();
  await seedBanners();
  await mongoose.disconnect();
  console.log('Done.');
  process.exit(0);
};

run().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
