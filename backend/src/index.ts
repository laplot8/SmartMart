import 'dotenv/config';
import { app } from './app';
import { connectDB } from './config/db';
import { PORT, NODE_ENV } from './config/constants';
import { startCronJobs } from './jobs/accountCleanupJob';

const start = async (): Promise<void> => {
  try {
    await connectDB();
    startCronJobs();
    app.listen(PORT, () => {
      console.log(`Server running in ${NODE_ENV} mode on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

start();
