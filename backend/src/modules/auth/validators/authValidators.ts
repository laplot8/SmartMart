import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email('Invalid email format').max(255),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  firstName: z.string().min(1, 'First name is required').max(100).trim(),
  lastName: z.string().min(1, 'Last name is required').max(100).trim(),
  role: z.enum(['customer', 'seller']).optional(),
  phone: z.string().max(20).optional(),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(1, 'Google ID token is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email format'),
});

export const sendOtpSchema = z.object({
  email: z.string().email('Invalid email format'),
});

export const verifyEmailSchema = z.object({
  email: z.string().email('Invalid email format'),
  otp: z.string().min(4).max(8),
});

export const verifyResetOtpSchema = z.object({
  email: z.string().email('Invalid email format'),
  otp: z.string().min(4).max(8),
});

export const resetPasswordSchema = z.object({
  email: z.string().email('Invalid email format'),
  otp: z.string().min(4).max(8),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

// Legacy link-based reset flow (POST /auth/reset-password) — distinct from
// the OTP-based resetPasswordSchema above, which despite the name shares
// nothing with this one except "resets a password."
export const resetPasswordTokenSchema = z.object({
  token: z.string().min(10, 'Invalid reset token'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const changePasswordSchema = z.object({
  oldPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const updateProfileSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(100).trim().optional(),
  lastName: z.string().min(1, 'Last name is required').max(100).trim().optional(),
  phone: z.string().max(20).optional(),
  avatar: z.string().max(2048).optional(),
});

export const addressSchema = z.object({
  label: z.string().min(1, 'Label is required').max(50),
  fullName: z.string().min(1, 'Full name is required').max(150),
  phone: z.string().min(1, 'Phone number is required').max(30),
  line1: z.string().min(1, 'Address line is required').max(255),
  line2: z.string().max(255).optional(),
  city: z.string().min(1, 'City is required').max(100),
  state: z.string().min(1, 'State is required').max(100),
  postalCode: z.string().min(1, 'Postal code is required').max(20),
  country: z.string().min(1, 'Country is required').max(100),
  isDefault: z.boolean().optional(),
});

export const updateAddressSchema = addressSchema.partial();

export const deleteAccountSchema = z.object({
  scope: z.enum(['account', 'shop']).optional().default('account'),
  reason: z.string().min(1, 'Please tell us why you are deleting this').max(1000),
});

export const sellerApplicationSchema = z.object({
  shopName: z.string().min(1, 'Shop name is required').max(150),
  phone: z.string().min(1, 'Phone number is required').max(30),
  description: z.string().max(1000).optional(),
  location: z.string().max(255).optional(),
  sellsFromHome: z.boolean().optional().default(false),
});
