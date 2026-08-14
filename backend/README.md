# smartmart-backend

Express + TypeScript + MongoDB API for SmartMart.

## Setup

```bash
npm install
cp .env.example .env   # fill in real values
npm run dev
```

Server runs on `http://localhost:3000` by default. `GET /health` is a liveness check.

## Required environment variables

See `.env.example` for the full list with explanations. In **production** (`NODE_ENV=production`), the server refuses to start unless these are set: `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGIN`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. JWT secrets are also rejected if they're short or match the placeholder values from `.env.example`.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start with nodemon (auto-restart on change) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled build (`dist/index.js`) |
| `npm test` | Run the Jest test suite (uses an in-memory MongoDB — no local Mongo needed) |
| `npm run lint` | ESLint |
| `npm run seed:products` | Seed sample products (dev only) |
| `npm run seed:banners` | Seed sample banners (dev only) |
| `npm run seed:email-logo` | Upload the branded logo used in HTML emails to Cloudinary (run once per environment) |
| `npm run migrate:product-images` | One-off migration for the legacy `Product.images: string[]` → `{url, publicId}[]` schema change (idempotent — safe to re-run) |

## Docker

```bash
docker compose up -d
```

Starts MongoDB 7 + the API together, using `Dockerfile` and `docker-compose.yml` in this directory.

## Testing

`npm test` spins up `mongodb-memory-server` automatically (see `src/__tests__/globalSetup.js`) — no external database needed. Test env vars (JWT secrets, etc.) are set there too.

## Architecture

Every feature under `src/modules/<name>/` follows the same layered pattern:

```
modules/<name>/
├── dto/            Request/response TypeScript shapes
├── repositories/    Mongoose queries only
├── services/        Business logic — throws AppError, never touches Express req/res
├── controllers/      Thin handlers — call the service, try/catch → next(error)
├── validators/       Zod schemas, applied via the validate() middleware on each route
├── routes/           Express Router with its middleware chain
└── index.ts          Barrel export
```

Cross-cutting concerns live outside `modules/`: `middlewares/` (auth, RBAC, rate limiting, sanitization, error handling), `services/` (FCM push, notification dispatch), `jobs/` (cron), `utils/` (auth helpers, honor score, coupon logic, order-status transitions).
