# Backend Modular Restructure

## Folder Structure

```
src/
├── config/                 # App configuration (env vars, constants, db)
├── controllers/            # Legacy — do not use for new code
├── errors/                 # AppError class, errorHandler, notFound middleware (re-exports)
├── auth/                   # JWT/password/OTP helpers (re-exports from utils/)
├── permissions/            # authenticate + authorize middlewares (re-exports)
├── database/               # DB connection (re-exports from config/db)
├── constants/              # Config constants (re-exports from config/)
├── notifications/          # FCM + notification service (re-exports)
├── emails/                 # Email utilities (re-exports)
├── logs/                   # Morgan logger (re-exports)
├── events/                 # Event system (placeholder)
├── dto/                    # Shared DTOs (future)
├── schemas/                # Zod validation schemas (future barrel)
├── routes/                 # Legacy — do not use for new code
├── middlewares/             # Express middlewares (cors, rateLimiter, validate, etc.)
├── models/                 # Mongoose schemas + interfaces
├── services/               # Legacy — do not use for new code
├── utils/                  # Utility functions (legacy)
├── validators/             # Legacy — do not use for new code
├── __tests__/              # Test files (legacy)
└── modules/                # Feature modules (NEW)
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
| Notifications | `../../../notifications` |
| Emails | `../../../emails` |
| Logger | `../../../logs` |

## Migration Steps (for future modules)

1. Create `modules/<name>/` with subdirectories
2. Initialize `dto/<name>Dto.ts` with request/response interfaces
3. Create `repositories/<name>Repository.ts` — extract ALL Mongoose queries from the old controller
4. Create `services/<name>Service.ts` — extract business logic, import repository
5. Create `controllers/<name>Controller.ts` — thin wrapper calling service methods
6. Copy validators to `validators/<name>Validators.ts`
7. Create `routes/<name>Routes.ts` — copy from old routes, update import paths
8. Create `index.ts` barrel
9. Update `src/app.ts` import to point to new module path
10. Run `npx tsc --noEmit` and `npm test`
11. Remove old files after verification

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

## Legacy Cleanup (pending)

After all modules verified, delete these old directories:
- `src/controllers/`
- `src/routes/` (except `index.ts`)
- `src/validators/` (except `index.ts` barrel)
- `src/services/` (except `fcm.ts` and `notificationService.ts` if still referenced)
- `src/utils/` (most utils now re-exported via shared infra barrels)
