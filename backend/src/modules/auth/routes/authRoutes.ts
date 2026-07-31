import { Router } from 'express';
import { authLimiter } from '../../../middlewares/rateLimiter';
import { validate } from '../../../middlewares/validate';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../validators/authValidators';
import {
  register,
  login,
  refreshToken,
  sendOtp,
  verifyEmail,
  forgotPassword,
  sendResetOtp,
  resetWithOtp,
  resetPassword,
} from '../controllers/authController';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/refresh', refreshToken);
router.post('/send-otp', authLimiter, sendOtp);
router.post('/verify-email', verifyEmail);
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), forgotPassword);
router.post('/send-reset-otp', authLimiter, sendResetOtp);
router.post('/reset-with-otp', validate(resetPasswordSchema), resetWithOtp);
router.post('/reset-password', resetPassword);

export default router;
