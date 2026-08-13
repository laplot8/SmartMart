import 'dotenv/config';
import { app } from './app';
import { connectDB } from './config/db';
import { PORT, NODE_ENV, IS_PRODUCTION } from './config/constants';
import { startCronJobs } from './jobs/accountCleanupJob';
import { startProductLifecycleCron } from './jobs/productLifecycleJob';
import { startOrderReceiptReminderCron } from './jobs/orderReceiptReminderJob';
import { startHonorScoreRecoveryCron } from './jobs/honorScoreRecoveryJob';

// Fails fast on missing config that would otherwise only surface later, as
// a confusing runtime error the first time a seller/admin tries to upload an
// image — better to refuse to boot with a clear message than to boot
// "successfully" into a half-working deployment.
const assertProductionConfig = (): void => {
  if (!IS_PRODUCTION) return;
  const required = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'];
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s) in production: ${missing.join(', ')}`,
    );
  }
};

const start = async (): Promise<void> => {
  try {
    assertProductionConfig();
    await connectDB();
    startCronJobs();
    startProductLifecycleCron();
    startOrderReceiptReminderCron();
    startHonorScoreRecoveryCron();
    app.listen(PORT, () => {
      console.log(`Server running in ${NODE_ENV} mode on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

start();
