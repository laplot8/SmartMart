# Monorepo Migration Notes

## What Changed

The two standalone projects were merged into a single monorepo:

| Old Location | New Location |
|---|---|
| `SmartMart/` (React Native app) | `smartmart/frontend/` |
| `smartmart-backend/` (Node.js API) | `smartmart/backend/` |

## Git History

The frontend's git history (`SmartMart/.git`) was moved to the root `smartmart/.git`. All old commits are preserved. Use `git log --follow frontend/<file>` to trace history back to the original project.

The backend (`smartmart-backend/`) had no git history — it starts fresh in this monorepo.

## File Changes

- **No files were modified.** Both projects retain their original folder structure, configs, and imports.
- Frontend `src/` feature-based layout and backend `src/modules/` modular layout are fully intact.
- Root `.gitignore` was created covering `node_modules/`, `.env`, build artifacts, and IDE files for both projects.
- Root `README.md` provides unified setup and run instructions.
- Root `package.json` provides convenience scripts (`dev:frontend`, `dev:backend`, `test:backend`, etc.).
- `docs/migration-notes.md` documents the migration.

## How to Run

These projects are self-contained. Run commands from each subdirectory independently:

```bash
# Frontend
cd smartmart/frontend
npm install
npx expo start

# Backend
cd smartmart/backend
npm install
npm run dev
```

Or use the root-level scripts:

```bash
cd smartmart
npm run dev:frontend  # runs `cd frontend && npm start`
npm run dev:backend   # runs `cd backend && npm run dev`
npm test:backend      # runs backend test suite
```

## Docker

The backend's `docker-compose.yml` and `Dockerfile` were moved to `backend/`. Run from the backend directory:

```bash
cd smartmart/backend
docker compose up -d
```

## Verification

- Backend: `npx tsc --noEmit` → 0 errors; `npm test` → 23/23 tests pass
- Frontend: `npx tsc --noEmit` → 8 pre-existing errors (React 19 compat, `getCurrentUserId` — unrelated to move)
