import cors, { CorsOptionsDelegate } from 'cors';
import { IS_PRODUCTION } from '../config/constants';

// `origin: undefined` (the previous production setting) is NOT "deny all" —
// the `cors` package treats a falsy/unset origin option as "reflect nothing
// restricted," which combined with credentials:true is both a real CORS hole
// and an invalid browser-rejected combination. Mobile clients (this app's
// primary consumer) don't send an `Origin` header at all, so they're
// unaffected either way; this allowlist only matters for browser-based
// callers (e.g. a future web admin panel), which must be explicitly listed.
const parseAllowedOrigins = (): string[] =>
  (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

if (IS_PRODUCTION && parseAllowedOrigins().length === 0) {
  throw new Error(
    'CORS_ORIGIN must be set to a comma-separated list of allowed origins in production.',
  );
}

const allowedOrigins = IS_PRODUCTION ? parseAllowedOrigins() : ['http://localhost:3001'];

const originDelegate: CorsOptionsDelegate = (req, callback) => {
  const origin = req.headers.origin;
  // No Origin header (native mobile clients, curl, server-to-server) — not a
  // browser CORS scenario, so there's nothing to restrict here; the API's
  // own auth/authorization middleware is what actually gates access.
  if (!origin || allowedOrigins.includes(origin)) {
    callback(null, {
      origin: true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    });
    return;
  }
  callback(null, { origin: false });
};

export const setupCors = (): ReturnType<typeof cors> => {
  return cors(originDelegate);
};
