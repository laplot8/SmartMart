import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { AppError } from '../../../errors';
import { OTP_EXPIRY_SECONDS } from '../../../config/auth';
import {
  hashPassword,
  comparePassword,
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  generateOtp,
  sendOtpEmail,
  sendResetPasswordEmail,
} from '../../../auth';
import * as authRepository from '../repositories/authRepository';
import type {
  RegisterRequestDto,
  LoginRequestDto,
  AuthResponseDto,
  TokenResponseDto,
  MessageResponseDto,
} from '../dto/authDto';

const ALLOWED_REGISTER_ROLES = ['customer', 'seller'] as const;

const buildAuthResponse = (user: {
  _id: unknown;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  status: string;
}): AuthResponseDto => ({
  user: {
    id: String(user._id),
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    status: user.status,
  },
  accessToken: generateAccessToken(user as any),
  refreshToken: generateRefreshToken(user as any),
});

export const register = async (dto: RegisterRequestDto): Promise<AuthResponseDto> => {
  const { email, password, firstName, lastName, phone, role } = dto;

  if (!email || !password || !firstName || !lastName) {
    throw new AppError('Email, password, firstName, and lastName are required', 400);
  }

  const sanitizedRole = ALLOWED_REGISTER_ROLES.includes(
    role as (typeof ALLOWED_REGISTER_ROLES)[number],
  )
    ? role!
    : 'customer';

  const existingUser = await authRepository.findUserByEmail(email);
  if (existingUser) {
    throw new AppError('Email already registered', 409);
  }

  const hashedPassword = await hashPassword(password);
  const otp = generateOtp();
  const otpExpiresAt = new Date(Date.now() + OTP_EXPIRY_SECONDS * 1000);

  const user = await authRepository.createUser({
    email,
    password: hashedPassword,
    firstName,
    lastName,
    phone,
    role: sanitizedRole as any,
    otp,
    otpExpiresAt,
  } as any);

  sendOtpEmail(user.email, otp).catch((err) => console.error('Failed to send OTP email:', err));

  return buildAuthResponse(user);
};

export const login = async (dto: LoginRequestDto): Promise<AuthResponseDto> => {
  const { email, password } = dto;

  if (!email || !password) {
    throw new AppError('Email and password are required', 400);
  }

  const user = await authRepository.findUserByEmailWithPassword(email);
  if (!user || !user.password) {
    throw new AppError('Invalid credentials', 401);
  }

  if (user.status === 'suspended') {
    throw new AppError('Account is suspended', 403);
  }

  const isPasswordValid = await comparePassword(password, user.password);
  if (!isPasswordValid) {
    throw new AppError('Invalid credentials', 401);
  }

  user.lastLoginAt = new Date();
  await authRepository.saveUser(user);

  return buildAuthResponse(user);
};

export const refreshTokens = async (refreshToken: string): Promise<TokenResponseDto> => {
  if (!refreshToken) {
    throw new AppError('Refresh token required', 400);
  }

  const decoded = verifyRefreshToken(refreshToken);
  const user = await authRepository.findUserById((decoded as jwt.JwtPayload).userId);

  if (!user) {
    throw new AppError('Invalid refresh token', 401);
  }

  const newAccessToken = generateAccessToken(user);

  return { accessToken: newAccessToken };
};

export const sendOtp = async (email: string): Promise<MessageResponseDto> => {
  if (!email) {
    throw new AppError('Email is required', 400);
  }

  const user = await authRepository.findUserByEmail(email, { selectOtp: true });
  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (user.isEmailVerified) {
    throw new AppError('Email already verified', 400);
  }

  const otp = generateOtp();
  user.otp = otp;
  user.otpExpiresAt = new Date(Date.now() + OTP_EXPIRY_SECONDS * 1000);
  await authRepository.saveUser(user);

  sendOtpEmail(user.email, otp).catch((err) => console.error('Failed to send OTP email:', err));

  return { message: 'OTP sent to your email' };
};

export const verifyEmail = async (email: string, otp: string): Promise<MessageResponseDto> => {
  if (!email || !otp) {
    throw new AppError('Email and OTP are required', 400);
  }

  const user = await authRepository.findUserByEmail(email, { selectOtp: true });
  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (user.isEmailVerified) {
    throw new AppError('Email already verified', 400);
  }

  if (!user.otp || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
    throw new AppError('OTP expired. Request a new one.', 400);
  }

  if (user.otp !== otp) {
    throw new AppError('Invalid OTP', 400);
  }

  user.isEmailVerified = true;
  user.otp = undefined;
  user.otpExpiresAt = undefined;
  await authRepository.saveUser(user);

  return { message: 'Email verified successfully' };
};

export const forgotPassword = async (email: string): Promise<MessageResponseDto> => {
  if (!email) {
    throw new AppError('Email is required', 400);
  }

  const user = await authRepository.findUserByEmail(email);
  if (!user) {
    throw new AppError('No account found with this email', 404);
  }

  const resetToken = crypto.randomUUID();
  user.resetPasswordToken = resetToken;
  user.resetPasswordExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
  await authRepository.saveUser(user);

  sendResetPasswordEmail(user.email, resetToken).catch((err) =>
    console.error('Failed to send reset email:', err),
  );

  return { message: 'Password reset link sent' };
};

export const sendResetOtp = async (email: string): Promise<MessageResponseDto> => {
  if (!email) {
    throw new AppError('Email is required', 400);
  }

  const user = await authRepository.findUserByEmail(email, { selectOtp: true });
  if (!user) {
    throw new AppError('No account found with this email', 404);
  }

  const otp = generateOtp();
  user.otp = otp;
  user.otpExpiresAt = new Date(Date.now() + OTP_EXPIRY_SECONDS * 1000);
  await authRepository.saveUser(user);

  sendOtpEmail(user.email, otp).catch((err) =>
    console.error('Failed to send reset OTP email:', err),
  );

  return { message: 'Reset code sent to your email' };
};

export const resetWithOtp = async (
  email: string,
  otp: string,
  newPassword: string,
): Promise<MessageResponseDto> => {
  if (!email || !otp || !newPassword) {
    throw new AppError('Email, OTP, and new password are required', 400);
  }

  const user = await authRepository.findUserByEmail(email, {
    selectOtp: true,
    selectPassword: true,
  });
  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (!user.otp || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
    throw new AppError('OTP expired. Request a new one.', 400);
  }

  if (user.otp !== otp) {
    throw new AppError('Invalid OTP', 400);
  }

  const hashedPassword = await hashPassword(newPassword);
  user.password = hashedPassword;
  user.otp = undefined;
  user.otpExpiresAt = undefined;
  await authRepository.saveUser(user);

  return { message: 'Password reset successfully' };
};

export const resetPassword = async (
  token: string,
  newPassword: string,
): Promise<MessageResponseDto> => {
  if (!token || !newPassword) {
    throw new AppError('Token and new password are required', 400);
  }

  const user = await authRepository.findUserByResetToken(token);
  if (!user) {
    throw new AppError('Invalid or expired reset token', 400);
  }

  const hashedPassword = await hashPassword(newPassword);
  user.password = hashedPassword;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpiresAt = undefined;
  await authRepository.saveUser(user);

  return { message: 'Password reset successfully' };
};
