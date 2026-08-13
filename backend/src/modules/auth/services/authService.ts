import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { Types } from 'mongoose';
import { AppError } from '../../../errors';
import { OTP_EXPIRY_SECONDS, GOOGLE_WEB_CLIENT_ID } from '../../../config/auth';
import {
  hashPassword,
  comparePassword,
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  generateOtp,
  otpMatches,
  sendOtpEmail,
  sendResetOtpEmail,
  sendResetPasswordEmail,
} from '../../../auth';
import * as authRepository from '../repositories/authRepository';
import cloudinary from '../../../config/cloudinary';
import { toImageDataUri } from '../../../utils/imageUpload';
import { softDeleteUser, requestSellerShopDeletion } from '../../../utils/accountDeletion';
import { sendWelcomeEmail, sendAccountDeletionRequestedEmail } from '../../../utils/accountEmails';
import { assertSellerCanDeleteShop } from '../../seller/services/sellerService';
import { liftSuspension, buildSuspensionMessage } from '../../../utils/suspensionService';
import { getHonorScore, getHonorScoreHistory } from '../../../utils/honorScore';
import {
  notifySellerApplicationReceived,
  notifyAdminNewSellerApplication,
  notifyWelcome,
  notifyWelcomeBack,
} from '../../../services/notificationService';

// A login only counts as a "welcome back" moment, not routine daily use,
// once the account has been dormant this long.
const WELCOME_BACK_DORMANCY_DAYS = 14;

// The client only registers its FCM device token *after* it receives this
// same request's response (see AuthContext.tsx — initPushNotifications()
// runs after login/verifyEmail/googleAuth resolve), so a welcome/welcome-back
// push sent synchronously here always fires before any device is
// registered to receive it — the push banner would silently never arrive.
// Passed through to notifyWelcome/notifyWelcomeBack as `pushDelayMs`, which
// delays only that push half of dispatch() — never the DB write, so the
// in-app notification/badge still shows up immediately instead of being
// invisible for this whole window too (see that function's own comment for
// what used to go wrong here).
const WELCOME_PUSH_DELAY_MS = 8000;

const sendWelcomeNotification = (user: IUser): void => {
  // sendWelcomeEmail never throws (see accountEmails.ts's safeSendEmail).
  sendWelcomeEmail(user);
  notifyWelcome(user, WELCOME_PUSH_DELAY_MS).catch((err) =>
    console.error('Failed to send welcome notification:', err),
  );
};

const sendWelcomeBackNotification = (user: IUser): void => {
  notifyWelcomeBack(user, WELCOME_PUSH_DELAY_MS).catch((err) =>
    console.error('Failed to send welcome-back notification:', err),
  );
};
import { IUser, IAddress } from '../../../models/User';
import type {
  RegisterRequestDto,
  LoginRequestDto,
  AuthResponseDto,
  RegisterResponseDto,
  AuthUserDto,
  TokenResponseDto,
  MessageResponseDto,
  UserProfileDto,
  UpdateProfileRequestDto,
  AddressDto,
  AddressInputDto,
} from '../dto/authDto';

// Seller access is granted only through the reviewed application flow
// (submitSellerApplication → admin approval) — registration itself can only
// ever create a customer account, even if the client sends role: 'seller'.
const ALLOWED_REGISTER_ROLES = ['customer'] as const;

const toProfileDto = (user: IUser): UserProfileDto => ({
  id: String(user._id),
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
  role: user.role,
  status: user.status,
  phone: user.phone,
  avatar: user.avatar,
  isEmailVerified: user.isEmailVerified,
  createdAt: user.createdAt.toISOString(),
  updatedAt: user.updatedAt.toISOString(),
});

const toAuthUser = (user: IUser): AuthUserDto => ({
  id: String(user._id),
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
  role: user.role,
  status: user.status,
});

const buildAuthResponse = (user: IUser): AuthResponseDto => ({
  user: toAuthUser(user),
  accessToken: generateAccessToken(user),
  refreshToken: generateRefreshToken(user),
});

export const register = async (dto: RegisterRequestDto): Promise<RegisterResponseDto> => {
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
    role: sanitizedRole,
    otp,
    otpExpiresAt,
  });

  sendOtpEmail(user.email, otp).catch((err) => console.error('Failed to send OTP email:', err));

  return { user: toAuthUser(user) };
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

  if (user.isDeleted) {
    throw new AppError('This account is no longer available', 403);
  }

  const isPasswordValid = await comparePassword(password, user.password);
  if (!isPasswordValid) {
    throw new AppError('Invalid credentials', 401);
  }

  if (!user.isEmailVerified) {
    throw new AppError('Please verify your email before logging in', 403);
  }

  // Eager check so a seller who logs back in right after their suspension
  // ends sees their listings restored immediately, rather than waiting for
  // the next hourly cron sweep.
  if (user.suspension?.active && new Date(user.suspension.endsAt) <= new Date()) {
    await liftSuspension(user);
  }

  if (user.suspension?.active) {
    throw new AppError(buildSuspensionMessage(user.suspension), 403, 'ACCOUNT_SUSPENDED');
  }

  const previousLoginAt = user.lastLoginAt;
  user.lastLoginAt = new Date();
  await authRepository.saveUser(user);

  if (isDormantReturn(previousLoginAt)) {
    sendWelcomeBackNotification(user);
  }

  return buildAuthResponse(user);
};

const isDormantReturn = (previousLoginAt: Date | undefined | null): boolean => {
  if (!previousLoginAt) return false;
  const dormantSince = Date.now() - new Date(previousLoginAt).getTime();
  return dormantSince >= WELCOME_BACK_DORMANCY_DAYS * 24 * 60 * 60 * 1000;
};

let googleClient: OAuth2Client | null = null;
const getGoogleClient = (): OAuth2Client => {
  if (!googleClient) googleClient = new OAuth2Client(GOOGLE_WEB_CLIENT_ID);
  return googleClient;
};

// Verifies the ID token Google's SDK hands the app after a native sign-in —
// the token itself is the proof of identity, so unlike login() there's no
// password to check and no info-leak-ordering concern with the account
// state checks below. Signs an existing account in, or silently creates a
// new (already-verified, since Google already verified the email) customer
// account on first sign-in — mirrors register()'s account shape but skips
// the OTP step entirely.
export const googleAuth = async (idToken: string): Promise<AuthResponseDto> => {
  if (!idToken) {
    throw new AppError('Google ID token is required', 400);
  }
  if (!GOOGLE_WEB_CLIENT_ID) {
    throw new AppError('Google Sign-In is not configured on the server', 501);
  }

  let email: string | undefined;
  let googleId: string | undefined;
  let firstName: string | undefined;
  let lastName: string | undefined;
  let emailVerified = false;
  try {
    const ticket = await getGoogleClient().verifyIdToken({
      idToken,
      audience: GOOGLE_WEB_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    email = payload?.email;
    googleId = payload?.sub;
    firstName = payload?.given_name;
    lastName = payload?.family_name;
    emailVerified = !!payload?.email_verified;
  } catch {
    throw new AppError('Invalid Google sign-in token', 401);
  }

  if (!email || !googleId) {
    throw new AppError('Could not read your Google account details', 400);
  }

  let user = await authRepository.findUserByEmail(email);
  let isNewUser = false;

  if (!user) {
    isNewUser = true;
    const randomPassword = crypto.randomBytes(32).toString('hex');
    const hashedPassword = await hashPassword(randomPassword);
    user = await authRepository.createUser({
      email,
      password: hashedPassword,
      firstName: firstName || 'SmartMart',
      lastName: lastName || 'User',
      role: 'customer',
      isEmailVerified: true,
      googleId,
    });
  } else {
    if (user.status === 'suspended') {
      throw new AppError('Account is suspended', 403);
    }
    if (user.isDeleted) {
      throw new AppError('This account is no longer available', 403);
    }
    if (user.suspension?.active && new Date(user.suspension.endsAt) <= new Date()) {
      await liftSuspension(user);
    }
    if (user.suspension?.active) {
      throw new AppError(buildSuspensionMessage(user.suspension), 403, 'ACCOUNT_SUSPENDED');
    }
    if (!user.googleId) user.googleId = googleId;
    if (!user.isEmailVerified && emailVerified) user.isEmailVerified = true;
  }

  const previousLoginAt = user.lastLoginAt;
  user.lastLoginAt = new Date();
  await authRepository.saveUser(user);

  if (isNewUser) {
    sendWelcomeNotification(user);
  } else if (isDormantReturn(previousLoginAt)) {
    sendWelcomeBackNotification(user);
  }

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

  // Mirrors login's checks — a suspended/deleted account must not be able
  // to mint a fresh, validly-signed access token just by hitting refresh;
  // otherwise this would be a backdoor around the suspension/deletion
  // gates enforced at login and on every authenticated request.
  if (user.isDeleted) {
    throw new AppError('This account is no longer available.', 403, 'ACCOUNT_DELETED');
  }
  if (user.suspension?.active && new Date(user.suspension.endsAt) > new Date()) {
    throw new AppError(buildSuspensionMessage(user.suspension), 403, 'ACCOUNT_SUSPENDED');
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

export const verifyEmail = async (email: string, otp: string): Promise<AuthResponseDto> => {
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

  if (!otpMatches(user.otp, otp)) {
    throw new AppError('Invalid OTP', 400);
  }

  user.isEmailVerified = true;
  user.otp = undefined;
  user.otpExpiresAt = undefined;
  user.lastLoginAt = new Date();
  await authRepository.saveUser(user);

  sendWelcomeNotification(user);

  return buildAuthResponse(user);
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

  const user = await authRepository.findUserByEmail(email, { selectResetOtp: true });
  if (!user) {
    throw new AppError('No account found with this email', 404);
  }

  const otp = generateOtp();
  user.resetOtp = otp;
  user.resetOtpExpiresAt = new Date(Date.now() + OTP_EXPIRY_SECONDS * 1000);
  await authRepository.saveUser(user);

  sendResetOtpEmail(user.email, otp).catch((err) =>
    console.error('Failed to send reset OTP email:', err),
  );

  return { message: 'Reset code sent to your email' };
};

// Checked, not consumed — lets the OTP screen give a real pass/fail result
// for the reset flow (mirroring verifyEmail's role for registration)
// without spending the code, since resetWithOtp still does its own
// authoritative check (and consumes it) at the moment the password
// actually changes.
export const verifyResetOtp = async (email: string, otp: string): Promise<MessageResponseDto> => {
  if (!email || !otp) {
    throw new AppError('Email and OTP are required', 400);
  }

  const user = await authRepository.findUserByEmail(email, { selectResetOtp: true });
  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (!user.resetOtp || !user.resetOtpExpiresAt || user.resetOtpExpiresAt < new Date()) {
    throw new AppError('OTP expired. Request a new one.', 400);
  }

  if (!otpMatches(user.resetOtp, otp)) {
    throw new AppError('Invalid OTP', 400);
  }

  return { message: 'OTP verified' };
};

export const resetWithOtp = async (
  email: string,
  otp: string,
  newPassword: string,
): Promise<AuthResponseDto> => {
  if (!email || !otp || !newPassword) {
    throw new AppError('Email, OTP, and new password are required', 400);
  }

  const user = await authRepository.findUserByEmail(email, {
    selectResetOtp: true,
    selectPassword: true,
  });
  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (!user.resetOtp || !user.resetOtpExpiresAt || user.resetOtpExpiresAt < new Date()) {
    throw new AppError('OTP expired. Request a new one.', 400);
  }

  if (!otpMatches(user.resetOtp, otp)) {
    throw new AppError('Invalid OTP', 400);
  }

  const hashedPassword = await hashPassword(newPassword);
  user.password = hashedPassword;
  user.resetOtp = undefined;
  user.resetOtpExpiresAt = undefined;
  user.lastLoginAt = new Date();
  await authRepository.saveUser(user);

  return buildAuthResponse(user);
};

export const getProfile = async (userId: string): Promise<UserProfileDto> => {
  const user = await authRepository.findUserById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  return toProfileDto(user);
};

// Same shape as the admin-facing lookup (adminService.getUserHonorScoreHistory)
// but scoped to the authenticated user's own record — this is what powers
// the customer/seller-facing Honor Score screen.
export const getOwnHonorScore = async (userId: string) => {
  const user = await authRepository.findUserById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const history = await getHonorScoreHistory(userId);
  return { score: getHonorScore(user), history };
};

export const updateProfile = async (
  userId: string,
  dto: UpdateProfileRequestDto,
): Promise<UserProfileDto> => {
  const user = await authRepository.findUserById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (dto.firstName !== undefined) user.firstName = dto.firstName;
  if (dto.lastName !== undefined) user.lastName = dto.lastName;
  if (dto.phone !== undefined) user.phone = dto.phone;
  if (dto.avatar !== undefined) user.avatar = dto.avatar;

  await authRepository.saveUser(user);

  return toProfileDto(user);
};

export const uploadAvatar = async (
  userId: string,
  file: { buffer: Buffer; mimetype: string },
): Promise<UserProfileDto> => {
  const user = await authRepository.findUserById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const dataUri = await toImageDataUri(file);
  const result = await cloudinary.uploader.upload(dataUri, {
    resource_type: 'image',
    folder: 'smartmart/avatars',
  });

  user.avatar = result.secure_url;
  await authRepository.saveUser(user);

  return toProfileDto(user);
};

const addressSubdocs = (user: IUser) =>
  user.addresses as unknown as Types.DocumentArray<IAddress & { _id: Types.ObjectId }>;

const toAddressDto = (addr: IAddress & { _id: unknown }): AddressDto => ({
  id: String(addr._id),
  label: addr.label,
  fullName: addr.fullName,
  phone: addr.phone,
  line1: addr.line1,
  line2: addr.line2,
  city: addr.city,
  state: addr.state,
  postalCode: addr.postalCode,
  country: addr.country,
  isDefault: addr.isDefault,
});

export const getAddresses = async (userId: string): Promise<AddressDto[]> => {
  const user = await authRepository.findUserById(userId);
  if (!user) throw new AppError('User not found', 404);
  return user.addresses.map((a) => toAddressDto(a as IAddress & { _id: unknown }));
};

export const addAddress = async (userId: string, dto: AddressInputDto): Promise<AddressDto[]> => {
  const user = await authRepository.findUserById(userId);
  if (!user) throw new AppError('User not found', 404);

  const makeDefault = dto.isDefault || user.addresses.length === 0;
  if (makeDefault) {
    user.addresses.forEach((a) => {
      a.isDefault = false;
    });
  }

  user.addresses.push({
    label: dto.label,
    fullName: dto.fullName,
    phone: dto.phone,
    line1: dto.line1,
    line2: dto.line2,
    city: dto.city,
    state: dto.state,
    postalCode: dto.postalCode,
    country: dto.country,
    isDefault: makeDefault,
  } as IAddress);

  await authRepository.saveUser(user);
  return user.addresses.map((a) => toAddressDto(a as IAddress & { _id: unknown }));
};

export const updateAddress = async (
  userId: string,
  addressId: string,
  dto: Partial<AddressInputDto>,
): Promise<AddressDto[]> => {
  const user = await authRepository.findUserById(userId);
  if (!user) throw new AppError('User not found', 404);

  const address = addressSubdocs(user).id(addressId);
  if (!address) throw new AppError('Address not found', 404);

  if (dto.label !== undefined) address.label = dto.label;
  if (dto.fullName !== undefined) address.fullName = dto.fullName;
  if (dto.phone !== undefined) address.phone = dto.phone;
  if (dto.line1 !== undefined) address.line1 = dto.line1;
  if (dto.line2 !== undefined) address.line2 = dto.line2;
  if (dto.city !== undefined) address.city = dto.city;
  if (dto.state !== undefined) address.state = dto.state;
  if (dto.postalCode !== undefined) address.postalCode = dto.postalCode;
  if (dto.country !== undefined) address.country = dto.country;
  if (dto.isDefault) {
    user.addresses.forEach((a) => {
      a.isDefault = String((a as IAddress & { _id: unknown })._id) === addressId;
    });
  }

  await authRepository.saveUser(user);
  return user.addresses.map((a) => toAddressDto(a as IAddress & { _id: unknown }));
};

export const deleteAddress = async (userId: string, addressId: string): Promise<AddressDto[]> => {
  const user = await authRepository.findUserById(userId);
  if (!user) throw new AppError('User not found', 404);

  const address = addressSubdocs(user).id(addressId);
  if (!address) throw new AppError('Address not found', 404);
  const wasDefault = address.isDefault;
  address.deleteOne();

  if (wasDefault && user.addresses.length > 0) {
    user.addresses[0].isDefault = true;
  }

  await authRepository.saveUser(user);
  return user.addresses.map((a) => toAddressDto(a as IAddress & { _id: unknown }));
};

export const setDefaultAddress = async (
  userId: string,
  addressId: string,
): Promise<AddressDto[]> => {
  const user = await authRepository.findUserById(userId);
  if (!user) throw new AppError('User not found', 404);

  const address = addressSubdocs(user).id(addressId);
  if (!address) throw new AppError('Address not found', 404);

  user.addresses.forEach((a) => {
    a.isDefault = String((a as IAddress & { _id: unknown })._id) === addressId;
  });

  await authRepository.saveUser(user);
  return user.addresses.map((a) => toAddressDto(a as IAddress & { _id: unknown }));
};

export const submitSellerApplication = async (
  userId: string,
  body: {
    shopName?: string;
    phone?: string;
    description?: string;
    location?: string;
    sellsFromHome?: boolean;
  },
): Promise<void> => {
  const user = await authRepository.findUserById(userId);
  if (!user) throw new AppError('User not found', 404);
  if (user.role !== 'customer') {
    throw new AppError('Only customer accounts can apply to become a seller', 400);
  }
  if (user.sellerApplication?.status === 'pending') {
    throw new AppError('You already have a pending seller application', 400);
  }

  const { shopName, phone, description, location, sellsFromHome } = body;
  if (!shopName?.trim() || !phone?.trim()) {
    throw new AppError('Shop name and phone are required', 400);
  }
  if (!sellsFromHome && !location?.trim()) {
    throw new AppError('Location is required unless you sell from home', 400);
  }

  user.sellerApplication = {
    status: 'pending',
    shopName: shopName.trim(),
    phone: phone.trim(),
    description: description?.trim(),
    location: sellsFromHome ? undefined : location?.trim(),
    sellsFromHome: !!sellsFromHome,
    submittedAt: new Date(),
  };
  await authRepository.saveUser(user);

  await Promise.all([notifySellerApplicationReceived(user), notifyAdminNewSellerApplication(user)]);
};

export const getSellerApplicationStatus = async (
  userId: string,
): Promise<{ role: string; application: IUser['sellerApplication'] | null }> => {
  const user = await authRepository.findUserById(userId);
  if (!user) throw new AppError('User not found', 404);
  return { role: user.role, application: user.sellerApplication ?? null };
};

export const deleteOwnAccount = async (
  userId: string,
  scope: 'account' | 'shop',
  reason: string,
): Promise<void> => {
  const user = await authRepository.findUserById(userId);
  if (!user) throw new AppError('User not found', 404);
  if (user.isDeleted) throw new AppError('Account already scheduled for deletion', 400);

  if (scope === 'shop') {
    if (user.role !== 'seller') throw new AppError('You do not have a shop to delete', 400);
    if (user.sellerDeletion?.active) {
      throw new AppError('Shop deletion is already scheduled', 400);
    }
    await assertSellerCanDeleteShop(userId);
    await requestSellerShopDeletion(user, reason);
    return;
  }

  if (user.role === 'seller') {
    await assertSellerCanDeleteShop(userId);
  }
  await softDeleteUser(user, 'self', reason);
  // Only for a self-requested deletion, not an admin-initiated one (see
  // adminService's own softDeleteUser calls) — this is specifically the
  // "was this you?" security alert for the case where the account holder's
  // own credentials triggered it, which is exactly what a compromised
  // account would look like too.
  await sendAccountDeletionRequestedEmail(user, user.purgeAt!);
};

export const changePassword = async (
  userId: string,
  oldPassword: string,
  newPassword: string,
): Promise<MessageResponseDto> => {
  const user = await authRepository.findUserByIdWithPassword(userId);
  if (!user || !user.password) {
    throw new AppError('User not found', 404);
  }

  const isOldPasswordValid = await comparePassword(oldPassword, user.password);
  if (!isOldPasswordValid) {
    throw new AppError('Current password is incorrect', 400);
  }

  const isSameAsOld = await comparePassword(newPassword, user.password);
  if (isSameAsOld) {
    throw new AppError('New password must be different from your current password', 400);
  }

  user.password = await hashPassword(newPassword);
  await authRepository.saveUser(user);

  return { message: 'Password changed successfully' };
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
