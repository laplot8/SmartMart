import cron from 'node-cron';
import { runHonorScoreRecoveryTick } from '../utils/honorScore';

let started = false;

// Runs daily. Same invocation guard as the other jobs — must only be called
// explicitly from index.ts after connectDB() succeeds, never at module-eval
// time (this module is transitively imported by every test file via
// supertest(app), and a live cron timer would leak into test runs).
export const startHonorScoreRecoveryCron = (): void => {
  if (started) return;
  started = true;
  cron.schedule('0 3 * * *', () => {
    runHonorScoreRecoveryTick().catch((err) => {
      console.error('honorScoreRecoveryJob: tick failed', err);
    });
  });
};
