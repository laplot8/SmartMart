import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import cloudinary from '../config/cloudinary';

// Publishes the branded logo used in the header of every HTML email to a
// fixed Cloudinary public_id (config/email.ts's EMAIL_LOGO_URL derives its
// URL from this same id, so nothing else needs updating once this has been
// run). `overwrite: true` + a deterministic public_id make this idempotent
// — re-running it just replaces the same asset instead of accumulating
// duplicates, so it's safe to re-run any time the source logo file changes.
const LOGO_PATH = path.resolve(__dirname, '../../../frontend/assets/images/logo-light.png');
const PUBLIC_ID = 'email-logo';
const FOLDER = 'smartmart/branding';

const run = async (): Promise<void> => {
  if (!fs.existsSync(LOGO_PATH)) {
    throw new Error(`Logo not found: ${LOGO_PATH}`);
  }

  const result = await cloudinary.uploader.upload(LOGO_PATH, {
    resource_type: 'image',
    public_id: PUBLIC_ID,
    folder: FOLDER,
    overwrite: true,
  });

  console.log(`Uploaded logo -> ${result.secure_url}`);
  console.log(`public_id: ${result.public_id}`);
};

run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Logo upload failed:', error);
    process.exit(1);
  });
