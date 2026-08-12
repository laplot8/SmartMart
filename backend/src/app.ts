import express, { Request, Response } from 'express';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import { setupCors } from './middlewares/cors';
import { logger } from './utils/logger';
import { errorHandler, notFound } from './middlewares/errorHandler';
import { apiLimiter } from './middlewares/rateLimiter';
import authRoutes from './modules/auth/routes/authRoutes';
import productRoutes from './modules/products/routes/productRoutes';
import categoryRoutes from './modules/categories/routes/categoryRoutes';
import bannerRoutes from './modules/banners/routes/bannerRoutes';
import reviewRoutes from './modules/reviews/routes/reviewRoutes';
import orderRoutes from './modules/orders/routes/orderRoutes';
import sellerRoutes from './modules/seller/routes/sellerRoutes';
import adminRoutes from './modules/admin/routes/adminRoutes';
import notificationRoutes from './modules/notifications/routes/notificationRoutes';
import wishlistRoutes from './modules/wishlist/routes/wishlistRoutes';
import paymentMethodRoutes from './modules/paymentMethods/routes/paymentMethodRoutes';
import reportRoutes from './modules/reports/routes/reportRoutes';

const app = express();

// Off by default (safe for a direct-to-internet deployment). Behind a
// reverse proxy / load balancer (Nginx, Render, Railway, Heroku, an AWS
// ALB — the common case in production), Express must be told to trust the
// `X-Forwarded-For` header it sets, or every request appears to originate
// from the proxy's single IP: express-rate-limit would then throttle every
// user as one shared bucket instead of per-client, and any code reading
// req.ip for auditing would be worthless. Blindly trusting it without
// actually being behind a proxy would let a client spoof its own IP to
// dodge rate limits, so this is opt-in via env var, not a hardcoded default.
if (process.env.TRUST_PROXY) {
  app.set('trust proxy', process.env.TRUST_PROXY);
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'", 'https://fcm.googleapis.com'],
      },
    },
  }),
);
app.use(setupCors());
app.use(logger);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
// Strips any request key starting with `$` or containing `.` from
// body/query/params — closes off Mongo operator injection (e.g.
// `?category[$regex]=...`) at the root for every route at once, rather than
// relying on each list endpoint to allowlist its query fields individually.
app.use(
  mongoSanitize({
    onSanitize: ({ key }) => {
      console.warn(`express-mongo-sanitize stripped a suspicious key: ${key}`);
    },
  }),
);
// Baseline throttle for every route; sensitive endpoints (auth, admin) layer
// stricter limiters on top of this in their own route files.
app.use(apiLimiter);

app.get('/', (_req: Request, res: Response) => {
  res.json({ message: 'SmartMart API', status: 'ok' });
});

app.use('/auth', authRoutes);
app.use('/products', productRoutes);
app.use('/categories', categoryRoutes);
app.use('/banners', bannerRoutes);
app.use('/reviews', reviewRoutes);
app.use('/orders', orderRoutes);
app.use('/seller', sellerRoutes);
app.use('/admin', adminRoutes);
app.use('/notifications', notificationRoutes);
app.use('/wishlist', wishlistRoutes);
app.use('/payment-methods', paymentMethodRoutes);
app.use('/reports', reportRoutes);

app.use('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use(notFound);
app.use(errorHandler);

export { app };
