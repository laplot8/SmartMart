# SmartMart

Full-stack e-commerce mobile application built with React Native (Expo) and Node.js/Express/MongoDB.

## Project Structure

```
smartmart/
├── frontend/          React Native app (Expo)
│   ├── src/           Active feature-based source (entry: index.js → src/app/App.tsx)
│   │   ├── app/       App shell, providers, theme/design tokens
│   │   ├── features/  Feature modules (auth, cart, checkout, seller, admin, ...)
│   │   ├── components/ Reusable UI components
│   │   ├── navigation/ React Navigation setup (AppNavigator + sub-navigators)
│   │   ├── context/   React contexts (Auth, Cart, Language, ...)
│   │   ├── api/       API clients
│   │   ├── utils/     Utility functions
│   │   └── assets/    Images/animations (shared root assets/ also used)
│   └── ...
│
├── backend/           Node.js/Express API
│   └── src/
│       ├── modules/   Feature modules (auth, products, orders, etc.)
│       ├── models/    Mongoose schemas
│       ├── config/    App configuration
│       ├── middleware/ Express middlewares
│       └── ...
│
├── docs/              Documentation
├── .gitignore         Root gitignore
├── package.json       Root scripts (npm workspaces)
└── README.md          This file
```

## Setup

### Prerequisites
- Node.js 18+
- npm 9+
- MongoDB 7+ (local or Docker)

### Frontend

```bash
cd frontend
npm install
npx expo start
```

The Expo dev server starts on `http://localhost:8081`. Use the Expo Go app on your phone or an emulator to run the app.

### Backend

1. Configure environment:

```bash
cd backend
cp .env.example .env
```

2. Edit `.env` with your MongoDB URI (default: `mongodb://localhost:27017/smartmart`).

3. Start the server:

```bash
cd backend
npm install
npm run dev
```

The API runs on `http://localhost:3000`.

#### Using Docker (MongoDB + API)

```bash
docker compose -f backend/docker-compose.yml up -d
```

### Run from root

```bash
# Start both in parallel (requires concurrently)
npm install -g concurrently
npm run dev          # runs both frontend and backend
npm run dev:frontend # frontend only
npm run dev:backend  # backend only
```

## Testing

```bash
# Frontend tests
cd frontend && npm test

# Backend tests (requires local MongoDB running on localhost:27017)
cd backend && npm test
```

## API Overview

| Prefix | Description |
|--------|-------------|
| `/auth` | Registration, login, password reset, email verification |
| `/products` | Public product listing and search |
| `/categories` | Product categories |
| `/cart` | Authenticated shopping cart |
| `/orders` | Order placement and management |
| `/seller` | Seller dashboard, products, orders |
| `/admin` | Admin user, product, order management |
| `/notifications` | Push notifications and FCM device registration |

## Verified Status

- **Backend**: `npx tsc --noEmit` → 0 errors; `npm test` → 23/23 tests pass (3/3 suites)
- **Frontend**: `npx tsc --noEmit` → 0 errors; `npm test` → 21/21 tests pass (App.test.tsx fails separately — pre-existing, imports legacy root `App.tsx`)
- **Live services**: MongoDB (local), Cloudinary (upload/delete), Mailtrap SMTP (send + inbox verified), Firebase (FCM init + Android package match)
- **Docker**: `docker compose -f backend/docker-compose.yml up -d` starts MongoDB 7 + API service

## Tech Stack

**Frontend**: React Native, Expo, TypeScript, React Navigation, Context API
**Backend**: Node.js, Express, TypeScript, MongoDB/Mongoose, Zod, JWT, Firebase Cloud Messaging
