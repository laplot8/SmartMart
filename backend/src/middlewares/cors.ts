import cors from 'cors';
import { IS_PRODUCTION } from '../config/constants';

export const corsOptions = {
  origin: IS_PRODUCTION ? undefined : 'http://localhost:3001',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
};

export const setupCors = (): ReturnType<typeof cors> => {
  return cors(corsOptions);
};
