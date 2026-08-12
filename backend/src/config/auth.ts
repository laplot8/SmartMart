// No insecure fallback: a hardcoded default secret baked into source control
// would let anyone who has ever seen this repo forge valid access tokens for
// any account (including admin) against a production deployment that forgot
// to set the env var. Fail loudly at startup instead of silently running
// with a known-to-everyone signing key.
const KNOWN_PLACEHOLDER_SECRETS = new Set([
  'jwt-access-secret',
  'jwt-refresh-secret',
  'change-me-access-secret',
  'change-me-refresh-secret',
]);

const requireSecret = (name: string): string => {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  if (process.env.NODE_ENV === 'production' && KNOWN_PLACEHOLDER_SECRETS.has(value)) {
    throw new Error(
      `${name} is still set to a placeholder value from .env.example — set a real secret before running in production.`,
    );
  }
  if (process.env.NODE_ENV === 'production' && value.length < 32) {
    throw new Error(`${name} is too short for production use — use a long, random secret.`);
  }
  return value;
};

export const JWT_ACCESS_SECRET = requireSecret('JWT_ACCESS_SECRET');
export const JWT_REFRESH_SECRET = requireSecret('JWT_REFRESH_SECRET');
export const JWT_ACCESS_EXPIRES = process.env.JWT_ACCESS_EXPIRES || '15m';
export const JWT_REFRESH_EXPIRES = process.env.JWT_REFRESH_EXPIRES || '7d';
export const OTP_EXPIRY_SECONDS = parseInt(process.env.OTP_EXPIRY_SECONDS || '300', 10);
export const OTP_LENGTH = parseInt(process.env.OTP_LENGTH || '6', 10);
export const BCRYPT_SALT_ROUNDS = parseInt(process.env.BCRYPT_SALT_ROUNDS || '10', 10);
export const GOOGLE_WEB_CLIENT_ID = process.env.GOOGLE_WEB_CLIENT_ID || '';
