import bcrypt from 'bcrypt';
import jwt, { SignOptions } from 'jsonwebtoken';
import { JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, JWT_ACCESS_EXPIRES, JWT_REFRESH_EXPIRES, BCRYPT_SALT_ROUNDS } from '../config/auth';
import { IUser } from '../models/User';
import { sendEmail } from './email';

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
  return jwt.sign(
    { userId: user._id, email: user.email },
    JWT_REFRESH_SECRET,
    options,
  );
};

export const verifyAccessToken = (token: string): jwt.JwtPayload | string => {
  return jwt.verify(token, JWT_ACCESS_SECRET);
};

export const verifyRefreshToken = (token: string): jwt.JwtPayload | string => {
  return jwt.verify(token, JWT_REFRESH_SECRET);
};

export const generateOtp = (): string => {
  const digits = '0123456789';
  let otp = '';
  for (let i = 0; i < 6; i++) {
    otp += digits.charAt(Math.floor(Math.random() * digits.length));
  }
  return otp;
};

export const sendOtpEmail = async (email: string, otp: string): Promise<void> => {
  await sendEmail({
    to: email,
    subject: 'Your SmartMart OTP Verification Code',
    body: `Your verification code is: ${otp}. It expires in 5 minutes.`,
  });
};

export const sendResetPasswordEmail = async (email: string, resetToken: string): Promise<void> => {
  const resetUrl = `${process.env.APP_URL || 'http://localhost:3001'}/auth/reset-password?token=${resetToken}`;
  await sendEmail({
    to: email,
    subject: 'Reset Your SmartMart Password',
    body: `Click the following link to reset your password: ${resetUrl}. This link expires in 1 hour.`,
  });
};