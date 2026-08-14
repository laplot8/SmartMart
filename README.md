# SmartMart

Full-stack e-commerce marketplace app — customer, seller, and admin roles — built with a bare React Native CLI frontend and a Node.js/Express/MongoDB backend.

For complete documentation (architecture, security, features, deployment, troubleshooting, production checklist), see **`docs/SmartMart-Documentation.docx`**.

## Project Structure

```
SmartMart/
├── frontend/          React Native 0.86 app (bare CLI — not Expo)
│   └── src/
│       ├── app/            App shell, providers, theme/design tokens
│       ├── features/       Feature modules (auth, cart, checkout, seller, admin, ...)
│       ├── components/     Reusable UI components
│       ├── navigation/     React Navigation v7 setup (root stack + sub-navigators)
│       ├── context/        React contexts (Auth, Cart, Wishlist, Notifications, ...)
│       ├── services/       HTTP client, Firebase messaging, secure token storage
│       └── utils/          i18n, formatting, image cropping, receipts
│
├── backend/           Node.js/Express API (TypeScript)
│   └── src/
│       ├── modules/        Feature modules (dto/repositories/services/controllers/validators/routes)
│       ├── models/         Mongoose schemas
│       ├── middlewares/    auth, RBAC, validation, rate limiting, sanitization, errors
│       ├── config/         env config, db, email, multer, cloudinary
│       ├── jobs/           cron jobs (account cleanup, stock lifecycle, receipt reminders)
│       └── services/       Cross-cutting (FCM push, notifications)
│
├── docs/               Project documentation (Word)
├── render.yaml         Backend deploy config (Render)
└── package.json        Root convenience scripts
```

## Prerequisites

- Node.js 22+, npm 9+
- MongoDB 7+ (local, Docker, or Atlas)
- For Android builds: Android Studio + SDK; for iOS: Xcode + CocoaPods (macOS only)

## Setup

### Backend

```bash
cd backend
npm install
cp .env.example .env   # fill in real values — see .env.example for what each key does
npm run dev
```

API runs on `http://localhost:3000`. `GET /health` is a liveness check.

Or with Docker (MongoDB + API together):

```bash
cd backend && docker compose up -d
```

### Frontend

```bash
cd frontend
npm install
npm start          # Metro bundler
npm run android    # in a second terminal — build & run on Android
npm run ios        # or: build & run on iOS (macOS only, run `bundle exec pod install` in ios/ first)
```

This is a **bare React Native CLI project, not Expo** — there is no `expo start`/`expo run` workflow.

### Root convenience scripts

```bash
npm run dev:frontend   # cd frontend && npm start
npm run dev:backend    # cd backend && npm run dev
npm run test:frontend
npm run test:backend
```

## Testing

```bash
cd backend && npm test    # Jest + Supertest + mongodb-memory-server
cd frontend && npm test   # Jest + @testing-library/react-native
```

Both suites are also run automatically in CI (`.github/workflows/ci.yml`) on every push/PR to `main`.

## API Overview

| Prefix | Description |
|---|---|
| `/auth` | Registration, login, Google Sign-In, OTP verification, password reset, profile, addresses |
| `/products` | Public product listing, search, detail, recommendations |
| `/categories` | Product categories |
| `/banners` | Home screen promotional banners |
| `/reviews` | Product reviews |
| `/orders` | Cart checkout, order tracking, cancellation, refund requests |
| `/wishlist` | Authenticated wishlist |
| `/payment-methods` | Saved payment methods |
| `/reports` | Product/seller reports |
| `/seller` | Seller dashboard, products, orders, withdrawals, analytics |
| `/admin` | Users, sellers, products, categories, coupons, banners, refunds, withdrawals, reports, analytics |
| `/notifications` | In-app notifications and FCM device registration |
| `/health` | Liveness check |

## Android Release

See `frontend/RELEASE_CHECKLIST.md` for the full signing/versioning/store-submission checklist. Release signing reads from `android/keystore.properties` (gitignored — never commit it); a release build fails loudly if that file is missing rather than silently falling back to the debug keystore (debug builds are unaffected).

## Tech Stack

**Frontend**: React Native 0.86 (bare CLI), TypeScript, React Navigation v7, Context API, Axios, react-native-keychain, react-native-image-crop-picker, Firebase Cloud Messaging + Notifee.
**Backend**: Node.js, Express, TypeScript, MongoDB/Mongoose, Zod, JWT + bcrypt, Cloudinary, Brevo (transactional email), Firebase Admin (push), node-cron.
