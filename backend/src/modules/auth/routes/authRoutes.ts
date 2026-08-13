import { Router } from 'express';
import { authLimiter } from '../../../middlewares/rateLimiter';
import { validate } from '../../../middlewares/validate';
import { authenticate } from '../../../middlewares/authenticate';
import upload from '../../../config/multer';
import {
  registerSchema,
  loginSchema,
  googleAuthSchema,
  forgotPasswordSchema,
  sendOtpSchema,
  verifyEmailSchema,
  verifyResetOtpSchema,
  resetPasswordSchema,
  resetPasswordTokenSchema,
  changePasswordSchema,
  updateProfileSchema,
  addressSchema,
  updateAddressSchema,
  sellerApplicationSchema,
  deleteAccountSchema,
} from '../validators/authValidators';
import {
  register,
  login,
  googleAuth,
  refreshToken,
  sendOtp,
  verifyEmail,
  forgotPassword,
  sendResetOtp,
  verifyResetOtp,
  resetWithOtp,
  resetPassword,
  changePassword,
  submitSellerApplication,
  getSellerApplicationStatus,
  deleteAccount,
  getProfile,
  getHonorScore,
  updateProfile,
  uploadAvatar,
  logout,
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
} from '../controllers/authController';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/google', authLimiter, validate(googleAuthSchema), googleAuth);
router.post('/refresh', authLimiter, refreshToken);
router.post('/send-otp', authLimiter, validate(sendOtpSchema), sendOtp);
router.post('/verify-email', authLimiter, validate(verifyEmailSchema), verifyEmail);
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), forgotPassword);
router.post('/send-reset-otp', authLimiter, validate(sendOtpSchema), sendResetOtp);
router.post('/verify-reset-otp', authLimiter, validate(verifyResetOtpSchema), verifyResetOtp);
router.post('/reset-with-otp', authLimiter, validate(resetPasswordSchema), resetWithOtp);
router.post('/reset-password', authLimiter, validate(resetPasswordTokenSchema), resetPassword);
router.post(
  '/change-password',
  authenticate,
  authLimiter,
  validate(changePasswordSchema),
  changePassword,
);
router.post('/logout', authenticate, logout);
router.post(
  '/seller-application',
  authenticate,
  validate(sellerApplicationSchema),
  submitSellerApplication,
);
router.get('/seller-application', authenticate, getSellerApplicationStatus);
router.delete('/account', authenticate, validate(deleteAccountSchema), deleteAccount);
router.get('/profile', authenticate, getProfile);
router.get('/honor-score', authenticate, getHonorScore);
router.put('/profile', authenticate, validate(updateProfileSchema), updateProfile);
router.post('/avatar', authenticate, upload.single('avatar'), uploadAvatar);
router.get('/addresses', authenticate, getAddresses);
router.post('/addresses', authenticate, validate(addressSchema), addAddress);
router.put('/addresses/:addressId', authenticate, validate(updateAddressSchema), updateAddress);
router.delete('/addresses/:addressId', authenticate, deleteAddress);
router.patch('/addresses/:addressId/default', authenticate, setDefaultAddress);

export default router;
