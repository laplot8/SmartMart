import bcrypt from 'bcrypt';
import crypto from 'crypto';
import jwt, { JwtPayload, SignOptions } from 'jsonwebtoken';
import { Request } from 'express';
import {
  JWT_ACCESS_SECRET,
  JWT_REFRESH_SECRET,
  JWT_ACCESS_EXPIRES,
  JWT_REFRESH_EXPIRES,
  BCRYPT_SALT_ROUNDS,
  OTP_EXPIRY_SECONDS,
  OTP_LENGTH,
} from '../config/auth';
import { IUser } from '../models/User';
import { sendEmail } from './email';
import { renderEmailHtml } from './emailTemplate';

export const hashPassword = async (password: string): Promise<string> => {
  return bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
};

export const comparePassword = async (password: string, hash: string): Promise<boolean> => {
  return bcrypt.compare(password, hash);
};

export const generateAccessToken = (user: Pick<IUser, '_id' | 'email' | 'role'>): string => {
  const options: SignOptions = { expiresIn: JWT_ACCESS_EXPIRES as SignOptions['expiresIn'] };
  return jwt.sign(
    { userId: user._id, email: user.email, role: user.role },
    JWT_ACCESS_SECRET,
    options,
  );
};

export const generateRefreshToken = (user: Pick<IUser, '_id' | 'email'>): string => {
  const options: SignOptions = { expiresIn: JWT_REFRESH_EXPIRES as SignOptions['expiresIn'] };
  return jwt.sign({ userId: user._id, email: user.email }, JWT_REFRESH_SECRET, options);
};

export const verifyAccessToken = (token: string): jwt.JwtPayload | string => {
  return jwt.verify(token, JWT_ACCESS_SECRET);
};

export const verifyRefreshToken = (token: string): jwt.JwtPayload | string => {
  return jwt.verify(token, JWT_REFRESH_SECRET);
};

// Decodes a Bearer token if present, but never throws — used on public
// endpoints (featured products, categories, search tracking) that
// personalize for logged-in users without requiring authentication.
export const getOptionalUserId = (req: Request): string | null => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    const decoded = verifyAccessToken(authHeader.split(' ')[1]);
    return (decoded as JwtPayload).userId || null;
  } catch {
    return null;
  }
};

// Plain `===`/`!==` on secrets short-circuits at the first differing byte,
// so response time leaks how many leading digits an attacker has guessed
// right. `crypto.timingSafeEqual` always compares in constant time — the
// length check first is safe because OTP length isn't itself a secret (it's
// a fixed, publicly-known config value, OTP_LENGTH).
export const otpMatches = (stored: string | undefined, candidate: string): boolean => {
  if (!stored) return false;
  const storedBuf = Buffer.from(stored);
  const candidateBuf = Buffer.from(candidate);
  if (storedBuf.length !== candidateBuf.length) return false;
  return crypto.timingSafeEqual(storedBuf, candidateBuf);
};

// crypto.randomInt is CSPRNG-backed (unlike Math.random) — worth it for a
// code that gates account access, and it's a drop-in swap.
export const generateOtp = (): string => {
  const digits = '0123456789';
  let otp = '';
  for (let i = 0; i < OTP_LENGTH; i++) {
    otp += digits.charAt(crypto.randomInt(digits.length));
  }
  return otp;
};

const otpExpiryMinutesLabel = (): string => {
  const minutes = Math.round(OTP_EXPIRY_SECONDS / 60);
  return `${minutes} minute${minutes === 1 ? '' : 's'}`;
};

export const sendOtpEmail = async (email: string, otp: string): Promise<void> => {
  const expiry = otpExpiryMinutesLabel();
  await sendEmail({
    to: email,
    subject: 'Verify your SmartMart account',
    body: `Your SmartMart email verification code is: ${otp}. It expires in ${expiry}.\n\nIf you didn't create a SmartMart account, you can ignore this email.`,
    html: renderEmailHtml({
      preheader: `Your verification code is ${otp}`,
      heading: 'Verify your email',
      paragraphs: [
        `Use the code below to verify your SmartMart account. It expires in ${expiry}.`,
        "If you didn't create a SmartMart account, you can ignore this email.",
      ],
      code: otp,
    }),
  });
};

// Deliberately worded/subjected differently from sendOtpEmail — the two
// purposes now use entirely separate OTP fields/values server-side too
// (see User.resetOtp), so nothing about this email should look like an
// email-verification code.
export const sendResetOtpEmail = async (email: string, otp: string): Promise<void> => {
  const expiry = otpExpiryMinutesLabel();
  await sendEmail({
    to: email,
    subject: 'Your SmartMart password reset code',
    body: `Your SmartMart password reset code is: ${otp}. It expires in ${expiry}.\n\nIf you didn't request a password reset, you can ignore this email — your password will not be changed.`,
    html: renderEmailHtml({
      preheader: `Your password reset code is ${otp}`,
      heading: 'Reset your password',
      paragraphs: [
        `Use the code below to reset your SmartMart password. It expires in ${expiry}.`,
        "If you didn't request a password reset, you can ignore this email — your password will not be changed.",
      ],
      code: otp,
    }),
  });
};

export const sendResetPasswordEmail = async (email: string, resetToken: string): Promise<void> => {
  const resetUrl = `${process.env.APP_URL || 'http://localhost:3001'}/auth/reset-password?token=${resetToken}`;
  await sendEmail({
    to: email,
    subject: 'Reset Your SmartMart Password',
    body: `Click the following link to reset your password: ${resetUrl}. This link expires in 1 hour.`,
    html: renderEmailHtml({
      preheader: 'Reset your SmartMart password',
      heading: 'Reset your password',
      paragraphs: [
        'Click the button below to reset your SmartMart password. This link expires in 1 hour.',
        "If you didn't request this, you can ignore this email — your password will not be changed.",
      ],
      button: { label: 'Reset Password', url: resetUrl },
    }),
  });
};
