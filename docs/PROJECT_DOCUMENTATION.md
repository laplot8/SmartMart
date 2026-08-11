# SmartMart — Full Project Documentation

> Generated from a full source audit (backend + frontend + infra). Version reflects
> the state of commit `30a7ed2` + uncommitted working-tree changes.

---

## 1. Project Overview

**SmartMart** is a full-stack e-commerce **marketplace** mobile application with three
roles:

| Role | Capability |
|---|---|
| **Customer** | Browse/search products, wishlist, cart, checkout, track orders, request refunds, review products, report listings, receive push notifications |
| **Seller** | Apply via review flow, manage shop profile/products/images/stock, fulfill orders, view earnings, withdraw balance, reply to reports, seller analytics |
| **Admin** | Manage users/sellers/applications/products/categories/coupons/banners, approve refunds & withdrawals, suspend/delete accounts, broadcast notifications, analytics dashboard, resolve reports, send strikes |

**Repository layout** (monorepo):

```
SmartMart/
├── backend/          Node.js + Express + MongoDB API (TypeScript)
│   └── src/
│       ├── modules/      Feature modules (controller / service / repository / routes / validators / dto)
│       ├── models/       Mongoose schemas (14 models)
│       ├── middlewares/  auth, RBAC, validation, rate limiting, errors
│       ├── config/       env config, db, email, multer, cloudinary
│       ├── jobs/         cron jobs (account cleanup, suspension lifting)
│       ├── scripts/      seed + migration scripts
│       └── services/     cross-cutting (FCM push, notifications)
├── frontend/         React Native 0.86 app (TypeScript, bare RN — not Expo)
│   ├── android/, ios/    Native projects
│   └── src/
│       ├── features/     90+ screens organized by feature
│       ├── components/   Reusable UI (cards, inputs, dialogs, charts, layouts…)
│       ├── navigation/   React Navigation v7 (root stack + tabs + sub-navigators)
│       ├── context/      Auth, Cart, Wishlist, Notifications, Theme, Language, StatusBar
│       ├── services/     Axios HTTP client, Firebase messaging
│       └── utils/        i18n, formatting, receipt printing, stock helpers
├── docs/              Documentation (this file, migration notes)
└── package.json       Root convenience scripts
```

---

## 2. Tech Stack

### Backend
| Concern | Technology |
|---|---|
| Runtime | Node.js 22 (Docker image `node:22-alpine`) |
| Framework | Express 4.21 |
| DB / ODM | MongoDB 7 / Mongoose 8.6 |
| Language | TypeScript 5.5 |
| Validation | Zod 4 |
| Auth | JWT (access 15m / refresh 7d), bcrypt, OTP (email) |
| Uploads | Multer (memory, 5 MB, images only) → Cloudinary |
| Email | Brevo transactional email API (HTTPS, not SMTP) |
| Push | firebase-admin FCM |
| Scheduling | node-cron (hourly) |
| Security | helmet, cors, express-rate-limit |
| Testing | Jest + supertest + mongodb-memory-server |
| Lint | ESLint + prettier |

### Frontend
| Concern | Technology |
|---|---|
| Framework | React Native 0.86.2 (bare RN CLI — **not** Expo; README is outdated) |
| Language | TypeScript ~6.0.3, React 19.2.3 |
| Navigation | React Navigation 7 (native-stack, bottom-tabs, drawer) |
| State | Context API (7 contexts) |
| HTTP | Axios (interceptors: auth header, token refresh queue, forced logout) |
| Push | @react-native-firebase/messaging + @notifee local notifications |
| Storage | AsyncStorage |
| UI extras | react-native-reanimated 4, lottie, vector-icons, toast-message, charts |
| Receipts | react-native-print, view-shot, camera-roll, share |
| Testing | Jest + @testing-library/react-native (34 tests) |

---

## 3. Backend Architecture

### 3.1 Module structure
Every feature follows the same pattern:

```
modules/<feature>/
├── index.ts            barrel export (service + controller)
├── routes/             Express Router
├── controllers/        request handling (thin)
├── services/           business logic
├── repositories/       DB access
├── validators/         Zod schemas
└── dto/                response shape helpers
```

### 3.2 API surface (14 endpoint groups)

**Public**
| Prefix | Endpoints | Notes |
|---|---|---|
| `GET /health` | health check | used by Docker HEALTHCHECK |
| `/products` | GET `/`, `GET /featured`, `GET /:id`, `POST /track-search`, `GET /popular-searches` | pagination (page/limit ≤100), sort (price/rating/name/newest), text search, category/brand filters |
| `/categories` | GET `/` | public |
| `/banners` | GET `/` | home banners |
| `/reviews` | GET `/product/:id`, POST `/` (auth) | rating aggregation |

**Authenticated**
| Prefix | Endpoints |
|---|---|
| `/auth` | register, login, refresh, send-otp, verify-email, forgot-password, send-reset-otp, reset-with-otp, reset-password, change-password, logout, seller-application (POST/GET), delete-account, profile (GET/PUT), avatar upload, addresses CRUD + default |
| `/cart` | GET, POST, PUT `/:itemId`, DELETE `/:itemId`, DELETE `/` |
| `/orders` | POST `/`, GET `/`, GET `/:id`, GET `/:id/tracking`, POST `/:id/refund-request`, PATCH `/:id/cancel`, PATCH `/:id/receive` |
| `/wishlist` | GET, POST, DELETE `/:productId` |
| `/notifications` | GET, PUT `/read-all`, PUT `/:id/read`, DELETE `/`, DELETE `/:id`, POST `/register-device`, POST `/unregister-device` |
| `/payment-methods` | GET, POST, PUT `/:id`, DELETE `/:id`, PATCH `/:id/default` |
| `/reports` | POST `/`, GET `/mine` |

**Seller-only** (`authenticate` + `authorize('seller')`)
| Prefix | Endpoints |
|---|---|
| `/seller` | products CRUD + image upload (max 5) + image delete, orders (list/detail/status update), earnings, withdrawals (POST/GET), dashboard, analytics, customers, shop profile (GET/PUT), reports (GET/reply) |

**Admin-only** (`authenticate` + `authorize('admin')` + strict rate limit)
| Prefix | Endpoints |
|---|---|
| `/admin` | users (list/detail/update/delete/suspend/lift), pending-deletions, sellers, seller-applications (approve/reject), products, orders, categories CRUD (+image), coupons CRUD, banners CRUD, broadcast, refund-requests, dashboard, analytics, withdrawals, reports (list/summary/reply/resolve/strike) |

### 3.3 Data models (14)
| Model | Key fields | Notable indexes |
|---|---|---|
| **User** | email, password (select:false), role, status, addresses[], fcmTokens[], interests{}, wishlist[], shopProfile, isDeleted, purgeAt, suspension, sellerApplication | email unique, role, status, purgeAt, suspension.active+endsAt |
| **Product** | name, slug, description, brand, category, price, compareAtPrice, stock, images[{url,publicId}], sellerId, sku, status, isFeatured, tags, rating, reviewCount, totalSold, totalRevenue, isDeleted, hiddenByAccountAction | slug/sku unique, text index on name+description, sellerId, category, price |
| **Category** | name, image | — |
| **Order** | orderNumber (auto `ORD-…`), userId, sellerId, items[], subtotal, tax, shipping, total, currency, status (placed→…→received/cancelled), refundStatus, paymentMethod, paymentStatus, shippingAddress, tracking | orderNumber unique, userId+createdAt, sellerId+createdAt, status |
| **Cart** | userId, items[] (productId, quantity) | userId unique |
| **Review** | productId, reviewerId, sellerId, rating, comment, isApproved | productId, reviewerId+productId |
| **Coupon** | code, discountType, value, status, appliesTo, limits | code unique |
| **Banner** | image, link, isActive | — |
| **Notification** | title, body, type, target (user/seller/admin), targetId, isRead | target+targetId, isRead |
| **PaymentMethod** | userId, type (card/bank/…), details, isDefault | userId |
| **ProductSearchStat** | query, count | query unique |
| **Report** | reporterId, productId, sellerId, category, reason, status, thread[] | status, sellerId, productId |
| **Withdrawal** | sellerId, amount, status, payout details | sellerId, status |
| **baseModel** | createdAt/updatedAt + helper interface | — |

### 3.4 Security middleware pipeline
1. **helmet** — hardened defaults + CSP (connect-src allows FCM), HSTS, referrer policy
2. **cors** — configurable origins
3. **logger** (morgan)
4. **express.json / urlencoded**
5. **Route-level rate limiting**: `authLimiter` 5 req/min (login/register/OTP), `apiLimiter` 100 req/min (public), `strictLimiter` 20 req/min (all admin routes)
6. **authenticate** — verifies JWT **and re-checks the DB on every request** (isDeleted + suspension), so suspension/deletion takes effect on the next API call
7. **authorize(...roles)** — RBAC
8. **validate(schema)** — Zod, applied to most mutating routes
9. **errorHandler** — AppError, CastError, ValidationError, duplicate-key (11000), MulterError; stack only in dev

### 3.5 Auth flow
- Register (role forced to `customer` server-side) → OTP email → verify-email → tokens issued
- Login → access + refresh tokens; refresh token exchanged at `POST /auth/refresh` (**not rotated** — same token re-issued)
- Password reset: forgot → OTP → reset-with-otp (no persistent reset token storage)
- Seller access **only** via application → admin approval (role claim refreshed via `forceTokenRefresh` notification flag)
- Account deletion: soft-delete → grace period → hourly cron purges seller products (Cloudinary images + stock tombstone) and anonymizes email; reviews preserved
- Suspension: timed (active + endsAt), lifts automatically via cron, push + in-app notification

### 3.6 Jobs & scripts
| Item | Purpose |
|---|---|
| `jobs/accountCleanupJob.ts` | hourly: purge expired soft-deletions, lift expired suspensions, auto-file withdrawals for suspended sellers |
| `scripts/seedProducts.ts` | seeds seller/categories/products (prints seed password to console) |
| `scripts/seedBanners.ts` | uploads banner images to Cloudinary + creates docs |
| `scripts/migrateProductImages.ts` | migrates legacy string image URLs → {url, publicId} |

### 3.7 Notification system
`services/notificationService.ts` (611 lines) covers 25+ event types: order placed/shipped/delivered/cancelled/received, refund updates, new orders to seller, withdrawal request/auto-filed/status/reminder, new review, seller application lifecycle, suspensions, low-stock, broadcast (all/customer/seller), reports (new report to seller, admin thresholds at 10/50, strike warnings, thread replies). Every notification is persisted **and** pushed via FCM multicast.

---

## 4. Frontend Architecture

### 4.1 Boot sequence
```
index.js
 └─ setupBackgroundHandler() (FCM background)
 └─ AppRegistry → src/app/App.tsx
     └─ SafeAreaProvider → StatusBarProvider → ThemeProvider → LanguageProvider
         → AuthProvider → CartProvider → WishlistProvider → NotificationProvider
             → PushNotificationListener (foreground/opened/notifee/token handlers)
             → AppNavigator → Splash → role-based routing
```

### 4.2 Navigation tree
- **AppNavigator** (root native stack, 34 screens): Splash, Main (tabs), auth screens, product/cart/checkout/orders, settings/support, Seller & Admin navigators, dev-only ComponentPreview
- **BottomTabNavigator**: HomeTab, SearchTab, CartTab, ProfileTab
- **SellerNavigator** (14 screens): Dashboard, Analytics, Products (list/add/edit), Orders (list/details), Customers, Earnings, Notifications, Withdraw, ShopProfile, Settings, Reports
- **AdminNavigator** (18 screens): Dashboard, Menu, Users, PendingDeletions, Sellers, Products, Orders, Categories, RefundRequests, Withdrawals, Coupons, Analytics, Notifications, Banners, Broadcast, Settings, Reports (+category view), SellerApplications

### 4.3 State management (Contexts)
| Context | Holds | Key behavior |
|---|---|---|
| AuthContext | user, tokens, auth actions | guest data (addresses, recent searches) merged into account on login; forced-logout handler for suspension/deletion |
| CartContext | cart items, totals | guest cart merge on login |
| WishlistContext | wishlist | server-backed, guest merge |
| NotificationContext | list, unread count | reloads on push |
| ThemeContext | light/dark + design tokens | AsyncStorage `@smartmart:theme` |
| LanguageContext | current language | AsyncStorage `@smartmart:language`; translations currently **English only** |
| StatusBarContext | status bar style | |

### 4.4 HTTP client (`services/api/httpClient.ts`)
- Base URL auto-derived from Metro `scriptURL` in dev (emulator → `10.0.2.2`); **production hardcoded to `http://10.0.2.2:3000`** (needs config)
- Request interceptor: attaches Bearer token, strips Content-Type for FormData (multipart)
- Response interceptor: single-flight refresh-token queue with retry-once; handles `ACCOUNT_SUSPENDED`/`ACCOUNT_DELETED` codes with forced logout
- Tokens stored in AsyncStorage (`@access_token`, `@refresh_token`, `@user_data`)

### 4.5 Push notifications
- Foreground: toast + notifee local notification + list reload
- Background/quit: FCM handler navigates by data (`orderId`, `productId`, `reportId`, `sellerId`, `type`)
- Token lifecycle: register/unregister with backend on login/logout; permission flow

### 4.6 Other notable pieces
- **i18n**: framework in place (`translations.ts` with typed dictionaries) — only `en` implemented
- **Receipts**: OrderReceipt + ReceiptCapture + printReceipt (react-native-print, view-shot, share)
- **Charts**: AnimatedBarChart, AnimatedProgressList for seller/admin analytics
- **Dev-only**: ComponentPreviewScreen listing all reusable components (dev builds only)

---

## 5. Infrastructure & DevOps

### 5.1 Docker
- `backend/Dockerfile` — multi-stage (`node:22-alpine`), non-root user (`nodeuser`), healthcheck against `/health`, production deps only
- `backend/docker-compose.yml` — `mongo:7` (volume `mongo_data`, healthcheck) + `api` (env from `.env`, depends on healthy mongo, `NODE_ENV=production`)

### 5.2 Environment (backend `.env.example`)
`PORT`, `MONGODB_URI`, `NODE_ENV`, JWT secrets/expiry, OTP settings, `APP_URL`, `BCRYPT_SALT_ROUNDS`, Cloudinary (cloud name/key/secret), `BREVO_API_KEY` + `MAIL_FROM`, Firebase service account (path or JSON).

### 5.3 Release readiness
- `frontend/RELEASE_CHECKLIST.md` — detailed Android (keystore/Gradle/Play) + iOS (certificates/Xcode/TestFlight) steps
- No `.github/workflows`, no CI, no staging environment, no Fastlane/EAS, no Sentry/Crashlytics configuration yet
- `frontend/firebase.json`, `google-services.json` (gitignored)

---

## 6. Verification Status (measured 2026-08-04)

| Check | Backend | Frontend |
|---|---|---|
| `tsc --noEmit` | ✅ 0 errors | ✅ 0 errors |
| `npm test` | ✅ 37/37 (5 suites: auth, product, order, review, upload) | ⚠️ 33/34 (1 failure in `AuthContext.test.tsx`) |
| ESLint | ❌ 77 errors — **all `prettier/prettier` formatting**, auto-fixable | ❌ 2 errors (unused import, exhaustive-deps) + 17 warnings (inline styles) |
| Live services | MongoDB, Cloudinary, Brevo API, Firebase FCM wired | — |

---

## 7. Known Gaps & Deviations (summary)

1. **README/AGENTS.md drift** — README describes Expo workflow; the app is bare React Native (`react-native start`); AGENTS.md still references Expo SDK 53 and deleted files (`sellerData.ts`, `api.ts`, `App.test.tsx` legacy).
2. **Multi-seller cart ordering** — `orderService.createOrder` assigns the order to the **first item's seller only** (`orderService.ts:83-87`); other sellers' items never reach their dashboards/notifications/earnings.
3. **Coupons unused** — full admin CRUD exists, but no checkout endpoint applies a coupon.
4. **Hardcoded pricing** — `tax = 0`, `shipping = 0`, `paymentStatus: 'paid'` fixed at order creation (`orderService.ts:79-95`).
5. **No payment gateway** — `paymentMethod` is a label; no Stripe/Razorpay/COD processing.
6. **Production API URL hardcoded** to `10.0.2.2:3000` (`httpClient.ts:66`).
7. **No refresh-token rotation/revocation** — same refresh token re-issued; no server-side blacklist.
8. **Insecure secret defaults** — `config/auth.ts` falls back to literal strings like `'jwt-access-secret'` if env vars are missing (should crash in production instead).
9. **i18n English-only** despite full framework.
10. **No CI/CD, monitoring, or error tracking** in place.
11. **Frontend test coverage minimal** — 2 context test files only; no screen/component/API tests, no E2E.

See `docs/IMPROVEMENTS_AND_ROADMAP.md` for the full prioritized plan.
