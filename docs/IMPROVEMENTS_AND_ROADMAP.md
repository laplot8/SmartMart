# SmartMart — Improvement Plan & Phased Roadmap

Prioritized improvements from every angle, followed by a phase-by-phase execution
plan with concrete, verifiable steps. Priority legend: **[C]** critical, **[H]** high,
**[M]** medium, **[L]** low.

---

## 1. Correctness & Business Logic

| # | Issue | Location | Priority |
|---|---|---|---|
| 1.1 | **Multi-seller cart breaks seller attribution.** An order with items from 2+ sellers is created with only the *first* item's `sellerId`. Other sellers never see the order, get no notification, no earnings, and stock decrements still happen for their products. Fix: split checkout into one order per seller (or multi-seller order with per-seller line groups). | `backend/src/modules/orders/services/orderService.ts:83-87` | C |
| 1.2 | **Coupons are decoration.** Full admin CRUD exists (`Coupon` model, admin screens) but checkout never validates/applies them. Wire coupon code → validation (active, not expired, appliesTo, min order, usage caps) → discount on `createOrder`. | `orderService.ts` + `features/checkout` | H |
| 1.3 | **Hardcoded order math.** `taxRate = 0`, `shipping = 0`, `paymentStatus: 'paid'` are baked in. Introduce configurable tax/shipping rules and only mark paid after gateway confirmation (or COD). | `orderService.ts:79-95` | H |
| 1.4 | **Order cancellation refunds.** `cancelOrder`/`requestRefund` flow exists, but nothing connects refund approval back to payment reversal or seller balance deduction. Define the money ledger end-to-end. | `orderService.ts`, `adminService.ts` | H |
| 1.5 | **Production base URL hardcoded** to `http://10.0.2.2:3000` in non-dev builds. Expose via build-time config (e.g., `app.config`, env at bundle time, or a config module). | `frontend/src/services/api/httpClient.ts:66` | C |
| 1.6 | **Failing frontend test** `AuthContext.test.tsx` (line ~203). Fix before merging anything else. | `frontend/__tests__/AuthContext.test.tsx` | C |
| 1.7 | **Seed script prints a live password** (`seedProducts.ts:439`). Log only a placeholder. | `backend/src/scripts/seedProducts.ts` | M |

## 2. Security

| # | Issue | Priority |
|---|---|---|
| 2.1 | **Refresh token rotation + revocation.** Re-issue a new refresh token per refresh and keep a server-side allowlist/blacklist (or token family + reuse detection). Currently a stolen refresh token is valid for 7 days and survives logout (`logout` doesn't invalidate). | C |
| 2.2 | **Fail-closed secrets.** `config/auth.ts` falls back to known literal JWT secrets. In production, `process.exit(1)` if env vars are missing rather than silently running with `'jwt-access-secret'`. | C |
| 2.3 | **FCM token pruning.** `sendPushNotification` logs per-multicast failures but never removes invalid tokens from `User.fcmTokens`; dead devices accumulate. Parse `response.responses` and unregister failed tokens. | M |
| 2.4 | **Email address change flow.** No endpoint to change email (re-verify via OTP). Customers are permanently bound to the registration email. | M |
| 2.5 | **OTP brute-force.** OTP verify routes aren't rate-limited (`/auth/verify-email`, `/auth/reset-with-otp` are outside `authLimiter`) and there's no attempt counter. Add per-email attempt limits + exponential lockout; hash stored OTPs. | H |
| 2.6 | **Rate-limit gap on money paths.** `createOrder`, refund requests, and seller withdrawals are unlimited; admin `strictLimiter` (20/min) will throttle legitimate bulk admin work. Per-route limits instead of one-for-all. | M |
| 2.7 | **HTML-unsafe text.** Products/descriptions accept raw HTML/scripts; the `escape.ts` util exists — apply it on render or sanitize server-side (e.g., with `sanitize-html`), and confirm the WebView is never fed raw listing content. | H |
| 2.8 | **Upload hardening.** Multer trusts `file.mimetype` only; verify magic bytes (or use Cloudinary's detection), enforce image dimensions, and add per-user upload quotas. | M |
| 2.9 | **CORS audit.** Verify `setupCors` whitelist is env-driven and locked to real origins in production. | M |
| 2.10 | **Secrets hygiene.** Confirm no `.env` files are tracked (`.gitignore` covers them); run a `git log -p` scan for accidentally committed keys. | L |

## 3. Architecture

| # | Issue | Priority |
|---|---|---|
| 3.1 | **No payment gateway.** Integrate Stripe (or Razorpay/Paystack) for cards + wallet, plus COD. Add webhook handlers, idempotency keys, and `paymentStatus` transitions. | H |
| 3.2 | **N+1 queries.** `createOrder` loads each product in a loop (`for…of` with `findProductById`); broadcast notifications query `findUserFcmTokens` per user. Batch with `$in`/`find({ _id: { $in } })`. | H |
| 3.3 | **No caching.** Analytics/dashboard aggregates recompute on every hit. Add Redis (or Mongo materialized views + TTL) for stats and popular searches. | M |
| 3.4 | **No message queue.** Notification fan-out (broadcast to every user) blocks request handlers. Move to a queue (BullMQ + Redis) so request latency is independent of notification work. | M |
| 3.5 | **No real-time tracking.** Order tracking is manual status polling. Consider WebSockets/SSE (or FCM data messages) for live status pushes. | L |
| 3.6 | **`any` leaks in frontend API layer** (`setUserData(user: any)` etc.). Type all API responses end-to-end from backend DTOs. | M |
| 3.7 | **Recommendation engine missing.** `interests` are tracked on every order but never consumed. Build "recommended for you" (category affinity) and surface it on Home. | M |
| 3.8 | **Legacy remnants.** README/AGENTS.md reference Expo and deleted files; `AppNavigator.tsx:167-169` has broken indentation; frontend `package.json` has stray deps (`test-renderer`, `@types/react-dom` in `dependencies`, `@dr.pogodin/react-native-fs` usage unclear). Clean up. | L |

## 4. Performance

| # | Issue | Priority |
|---|---|---|
| 4.1 | **Unbounded list endpoints.** `GET /orders` (user & seller) and `GET /notifications` return everything; add pagination/`limit`+`cursor`. | M |
| 4.2 | **Text-search scale.** `$text` on name+description works at small scale; add typo-tolerance (edge-ngrams / synonym map), sort by `ProductSearchStat` popularity, and cache top queries. | M |
| 4.3 | **Image delivery.** Cloudinary URLs are used raw; generate responsive `f_auto/q_auto/w_` transformations for list thumbnails vs. detail hero. | M |
| 4.4 | **List virtualization.** Confirm every product/order FlatList uses `getItemLayout`/`windowSize` tuning and memoized rows (ProductCard). | L |
| 4.5 | **DB indexes audit.** Verify `Review.productId`, `Report.status`, `Notification.target+targetId` are indexed for the hot paths (`productService`, `adminService` filters). | M |

## 5. Testing

| # | Gap | Priority |
|---|---|---|
| 5.1 | Backend suite covers 5 modules; add tests for cart, wishlist, notifications, reports, withdrawals, seller-applications, suspensions, coupons. | H |
| 5.2 | Frontend has only 2 context test files. Add screen tests (Login, Home, ProductDetail, Checkout) with mocked API layer, and component tests for ProductCard/StatusBadge/etc. | H |
| 5.3 | **No E2E.** Add Maestro (fastest to set up with bare RN) or Detox flows: register→browse→cart→checkout→seller fulfill→admin ship. | M |
| 5.4 | **No coverage thresholds.** Configure `coverageThreshold` in Jest so regressions fail CI. Start 60/70/70. | M |
| 5.5 | **Fix `AuthContext.test.tsx` failure** and delete the stale `App.test.tsx` referencing the legacy root. | C |
| 5.6 | **API contract tests.** Add a shared request/response validation test over the open routes (e.g., supertest snapshot of error shape `{success,error:{message,code}}`). | L |

## 6. DevOps / CI / CD

| # | Gap | Priority |
|---|---|---|
| 6.1 | **No CI.** Add GitHub Actions: job 1 backend (install → tsc → eslint --fix check → jest with mongodb-memory-server), job 2 frontend (install → tsc → eslint → jest). Gate merges to `main`. | C |
| 6.2 | **Fix 77 backend lint errors** (`eslint --fix`, all prettier) and the 2 frontend errors; then enforce `--max-warnings 0` in CI. | C |
| 6.3 | **Staging environment.** Deploy backend to a free tier (Render/Railway/Fly) with a Mongo Atlas cluster; add a `NODE_ENV=staging` config and a real CORS origin. | H |
| 6.4 | **MongoDB backups.** Document/automate nightly `mongodump` (or Atlas continuous backups) + restore drill. | H |
| 6.5 | **Error monitoring.** Add Sentry: backend (`@sentry/node` in errorHandler) + frontend (`@sentry/react-native`) with release tracking; replace raw `console.error` in services. | H |
| 6.6 | **Structured logging.** Replace morgan/console with `pino` (JSON, request IDs) and a request-id middleware; keep dev pretty-printing. | M |
| 6.7 | **Mobile release automation.** Fastlane lanes (`lane beta`, `lane release`) wrapping `gradlew bundleRelease` + App Store upload; wire to CI on tags. | M |
| 6.8 | **Secret management.** Move env to the platform's secrets store (GitHub secrets / Render env) and add a `.env.example` diff check in CI. | M |
| 6.9 | **Health/readiness for Mongo** (`/health` should ping the DB) and metrics endpoint (`/metrics` with prom-client) for uptime monitoring. | L |

## 7. Product / UX

| # | Gap | Priority |
|---|---|---|
| 7.1 | **i18n languages.** Framework is ready; add at least 2–3 locales (the app has the machinery, single `en` dict). Consider Hindi, Arabic (RTL!), Spanish. | M |
| 7.2 | **Deep linking.** Notifications navigate in-app only; add universal links / app links so taps open the app directly (important for App Store review of push flows). | M |
| 7.3 | **Recommendations on Home** using tracked `interests` + purchase history. | M |
| 7.4 | **Order tracking UX.** Show timeline with estimated delivery; allow sellers to add tracking numbers (model supports `trackingNumber`/`trackingUrl`). | M |
| 7.5 | **Wishlist → cart bulk move** and stock/price alerts for wishlist items. | L |
| 7.6 | **Onboarding / empty states polish** — EmptyState component exists; map it onto every list screen. | L |
| 7.7 | **Accessibility pass.** Screen-reader labels, touch targets ≥44pt, `accessibilityRole` on key controls; verify contrast in dark mode. | M |
| 7.8 | **Offline resilience.** Cart/wishlist cached locally (they partially are); add request queue or "offline" banner via `@react-native-community/netinfo` (already installed but unused?). | M |
| 7.9 | **Seller onboarding polish** — application status screen, payout method validation, and earnings ledger detail per order. | L |

## 8. Compliance & Business

| # | Gap | Priority |
|---|---|---|
| 8.1 | **GDPR data export** — user downloads own data (account, orders, reviews). Deletion is already implemented (soft + purge) — good. | M |
| 8.2 | **Analytics SDK** — Crashlytics (Android) enabled in checklist; add Google Analytics/Firebase Analytics for funnels (registration→purchase). | M |
| 8.3 | **Suspension/refund policy transparency** in Terms & Privacy screens (they exist; keep in sync with real policies). | L |
| 8.4 | **Admin audit log** — record who changed what (order status, suspensions, withdrawals) for accountability. | M |

---

## Phased Execution Roadmap

Each phase ends in a **definition of done** (checks you can run). Phases build on each
other; ~1–2 weeks per phase for a single developer.

### Phase 0 — Stabilize & Hygiene (Week 1)
1. `cd backend && npx eslint . --fix` (clears all 77 prettier errors); fix the 2 frontend lint errors.
2. Fix `AuthContext.test.tsx` failure; delete stale `App.test.tsx`; update README (bare RN, not Expo), `frontend/AGENTS.md`, and `frontend/package.json` cleanup (move `@types/react-dom`, drop `test-renderer`).
3. Fix **1.5** production API URL via build config.
4. Fix **1.7** seed password logging.
5. Fix **1.6** formatting in `AppNavigator.tsx`.
6. **DoD:** `tsc` clean both, `npm test` green both (37/37, 34/34), `eslint --max-warnings 0` green both, README accurate.

### Phase 1 — Money Correctness (Weeks 2–3)
1. **1.1 Multi-seller checkout**: split cart into one order per seller on `createOrder`; update CartScreen/CheckoutScreen to display per-seller orders + per-order totals; adjust `notifySellerNewOrder` and earnings accordingly.
2. **1.2 Coupons**: validate & apply in `createOrder` (min amount, expiry, usage count, per-user cap), show discount line in checkout, add coupon field UI.
3. **1.3 Configurable tax/shipping**: admin settings (tax %, shipping fee/free-threshold), recompute totals server-side only.
4. **2.1 Refresh rotation**: issue new refresh token on each `/auth/refresh`, persist hashed token with device id, revoke on logout/password change; update httpClient to store the new token.
5. **2.2 Fail-closed secrets** in `config/auth.ts` when `NODE_ENV === 'production'`.
6. **DoD:** manual E2E cart test with 2 sellers creates 2 orders; coupon math verified; refresh reuse is rejected; `createOrder` unit tests extended.

### Phase 2 — CI/CD & Test Coverage (Weeks 4–6)
1. **6.1 GitHub Actions** pipeline (backend + frontend jobs with the Phase-0 checks).
2. **5.1** extend backend tests (cart, wishlist, notifications, reports, withdrawals, seller-applications, coupons, suspension).
3. **5.2** frontend screen/component tests with mocked API (Login, Home, ProductDetail, Checkout, ProductCard).
4. **5.4** Jest `coverageThreshold` (start 60/70/70).
5. **6.3 Staging**: deploy backend to Render/Railway + Mongo Atlas; wire `.env` secrets; real CORS origin.
6. **DoD:** CI green on every PR; backend ≥60% line coverage; staging URL reachable and app connects to it (production URL config used).

### Phase 3 — Observability & Performance (Weeks 7–9)
1. **6.5 Sentry** backend + frontend; breadcrumbs for API failures; release tracking.
2. **6.6 pino** structured logs + request IDs; keep dev pretty output.
3. **3.2 kill N+1** in `createOrder` (batch product fetch) and notification fan-out (batch FCM tokens query).
4. **4.1 paginate** `/orders` (user+seller) and `/notifications`; update screens with infinite scroll.
5. **6.4 MongoDB backup** automation (cron `mongodump` to S3/Atlas continuous) + documented restore drill.
6. **3.3 Redis caching** for analytics/dashboard aggregates + popular searches (or Mongo TTL materialized views if Redis ops aren't available).
7. **DoD:** Sentry captures a seeded error; pino JSON logs with request IDs; orders endpoint returns pages; restore drill passes.

### Phase 4 — Payments & Ledger (Weeks 10–13)
1. **3.1 Payment gateway** (Stripe recommended): client PaymentSheet, server intent + webhook, idempotency, `paymentStatus` transitions, refund webhook linking **1.4** to seller balance.
2. **1.4 Refund ledger**: approved refunds deduct seller balance and record in Withdrawal/Earnings tables; notify all parties.
3. **2.3 FCM token pruning** on multicast failures.
4. **8.4 Admin audit log** model + screens for sensitive mutations.
5. **DoD:** real (sandbox) card purchase completes; webhook refund updates seller balance; dead FCM tokens pruned.

### Phase 5 — Product Experience (Weeks 14–17)
1. **7.1 i18n**: add 2 languages (e.g., Hindi + Arabic with RTL layout) — requires `I18nManager` work in bare RN.
2. **7.2 Deep links** (Android app links + iOS universal links) for order/product/notification routes.
3. **3.7 / 7.3 Recommendations** — "based on your interests" on Home from `interests` + purchase history.
4. **7.4 Tracking UX** — seller adds courier + tracking number; customer timeline + push on `shipped`.
5. **7.8 Offline banner** via NetInfo (already a dependency) and cached cart/wishlist reads.
6. **7.7 Accessibility pass** on top 20 screens.
7. **DoD:** app fully usable in 3 languages; tapping a push from quit state deep-links correctly; recommendations render from real data.

### Phase 6 — Scale & Quality of Life (Weeks 18–21)
1. **3.4 Message queue** (BullMQ + Redis) for notification fan-out and emails.
2. **5.3 E2E** (Maestro) flows wired into CI.
3. **6.7 Fastlane** lanes + tag-triggered release builds; **6.8** full secrets management.
4. **3.5 Real-time order status** (SSE/WebSocket or FCM data messages).
5. **8.1 GDPR export** endpoint + UI.
6. **4.3 Responsive Cloudinary transformations**; **4.2 search typos**; **8.2 analytics funnel**.
7. **DoD:** broadcast to 10k users doesn't block API; E2E green in CI; store build from a git tag; export endpoint passes a manual GDPR test.

### Phase 7 — Continuous Improvement (ongoing)
- Monthly dependency upgrade PRs (`npm audit` + Renovate), quarterly review of the gap table above, per-release regression of Phase-0 checks.

---

## Quick Wins (do this week)
- `backend`: `npx eslint . --fix` (77 fixes in one command)
- Fix `AuthContext.test.tsx` failure
- Fail-closed JWT secrets in production
- Replace hardcoded production API URL
- Stop logging the seed password
