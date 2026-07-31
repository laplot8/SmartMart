# Backend Modular Restructure

## Folder Structure

```
src/
├── config/                 # App configuration (env vars, constants, db, email)
├── errors/                 # AppError class, errorHandler, notFound middleware (re-exports)
├── auth/                   # JWT/password/OTP helpers (re-exports from utils/)
├── permissions/            # authenticate + authorize middlewares (re-exports)
├── middlewares/            # Express middlewares (cors, rateLimiter, validate, etc.)
├── models/                 # Mongoose schemas + interfaces
├── services/               # Shared infra: fcm.ts, notificationService.ts (event + push)
├── utils/                  # Utility functions (auth, email, escape, logger, orderStatus)
├── __tests__/              # Test files (exercise module-wired app)
└── modules/                # Feature modules (ACTIVE)
    ├── auth/               # ✅ DONE
    ├── products/           # ✅ DONE
    ├── categories/         # ✅ DONE
    ├── cart/               # ✅ DONE
    ├── orders/             # ✅ DONE
    ├── reviews/            # ✅ DONE
    ├── seller/             # ✅ DONE
    ├── admin/              # ✅ DONE
    └── notifications/      # ✅ DONE
```

## Module Architecture

Each module follows Controller → Service → Repository pattern:

```
modules/<name>/
├── dto/<name>Dto.ts            # Request/response TypeScript interfaces
├── repositories/<name>Repository.ts  # Mongoose queries only
├── services/<name>Service.ts    # Business logic, throws AppError
├── controllers/<name>Controller.ts # Thin handlers, calls service, try/catch → next(error)
├── validators/<name>Validators.ts  # Zod validation schemas
├── routes/<name>Routes.ts       # Express Router with middleware chain
└── index.ts                     # Barrel exports
```

## Import Rules

| From Module | Import Path |
|------------|-------------|
| AppError | `../../../errors` |
| Auth helpers (hashPassword, JWT, etc.) | `../../../auth` |
| authenticate / authorize | `../../../permissions` |
| Models | `../../../models/ModelName` |
| Config | `../../../config/...` |
| Middlewares (validate, rateLimiter) | `../../../middlewares/...` |
| Notifications (event + push) | `../../../services/notificationService` |
| Email | `../../../utils/email` |
| Logger | `../../../utils/logger` |

## Migration Steps (for future modules)

1. Create `modules/<name>/` with subdirectories
2. Initialize `dto/<name>Dto.ts` with request/response interfaces
3. Create `repositories/<name>Repository.ts` — ALL Mongoose queries live here
4. Create `services/<name>Service.ts` — business logic only, import repository
5. Create `controllers/<name>Controller.ts` — thin wrapper calling service methods
6. Copy validators to `validators/<name>Validators.ts`
7. Create `routes/<name>Routes.ts` with middleware chain
8. Create `index.ts` barrel
9. Mount the route in `src/app.ts`
10. Run `npx tsc --noEmit` and `npm test`

## Status

- ✅ auth — migrated and tested
- ✅ products — migrated
- ✅ categories — migrated
- ✅ cart — migrated
- ✅ orders — migrated
- ✅ reviews — migrated
- ✅ seller — migrated
- ✅ admin — migrated
- ✅ notifications — migrated

## Legacy Cleanup (completed 2026-07-31)

Deleted during audit:
- `src/controllers/` (all 10 legacy fat controllers)
- `src/routes/` (all 10 legacy route files)
- `src/validators/` (all 8 legacy validator files)
- `src/middlewares/requestLogger.ts` (unused)
- Orphan barrels: `constants/`, `notifications/`, `logs/`, `emails/`, `database/`, `models/index.ts`
- Empty placeholder dirs: `events/`, `dto/`, `schemas/`, `modules/auth/tests/`

Also fixed during audit:
- `utils/orderStatus.ts` no longer queries mongoose directly — uses `productRepository.restoreStockForOrder`
- `services/notificationService.ts` DB access moved to `notifications/notificationRepository` (`createNotification`, `findUserFcmTokens`)
- `apiLimiter` applied to public products/categories routes; `strictLimiter` on admin routes
- `POST /reviews` now verifies the user purchased the product (403 otherwise)
