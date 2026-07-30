import { logger } from './logger';

const SALT = 'sm_';

const encode = (str: string): string => {
  try {
    return (globalThis as any).btoa(SALT + str);
  } catch (e) {
    logger.error('password: encode error', e);
    return str;
  }
};

const decode = (encoded: string): string | null => {
  try {
    const decoded = (globalThis as any).atob(encoded);
    if (!decoded.startsWith(SALT)) return null;
    return decoded.slice(SALT.length);
  } catch (e) {
    logger.error('password: decode error', e);
    return null;
  }
};

export const hashPassword = (password: string): string => {
  return encode(password);
};

export const verifyPassword = (
  password: string,
  stored: string,
): boolean => {
  const plain = decode(stored);
  if (plain !== null) return plain === password;
  return stored === password;
};
