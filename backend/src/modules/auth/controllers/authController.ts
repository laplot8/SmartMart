import { Response, NextFunction } from 'express';
import { Request } from 'express';
import * as authService from '../services/authService';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';

export const register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await authService.register(req.body);
    res.status(201).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await authService.login(req.body);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const googleAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await authService.googleAuth(req.body.idToken);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const refreshToken = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await authService.refreshTokens(req.body.refreshToken);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const sendOtp = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await authService.sendOtp(req.body.email);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const verifyEmail = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await authService.verifyEmail(req.body.email, req.body.otp);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await authService.forgotPassword(req.body.email);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const sendResetOtp = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await authService.sendResetOtp(req.body.email);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const verifyResetOtp = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await authService.verifyResetOtp(req.body.email, req.body.otp);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const resetWithOtp = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await authService.resetWithOtp(
      req.body.email,
      req.body.otp,
      req.body.newPassword,
    );
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const logout = async (
  _req: AuthenticatedRequest,
  res: Response,
  _next: NextFunction,
): Promise<void> => {
  res.json({ success: true, message: 'Logged out successfully' });
};

export const getProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await authService.getProfile(req.user.userId);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getHonorScore = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await authService.getOwnHonorScore(req.user.userId);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await authService.updateProfile(req.user.userId, req.body);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const uploadAvatar = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const file = req.file as Express.Multer.File | undefined;
    if (!file) {
      res.status(400).json({ success: false, error: { message: 'No image file provided' } });
      return;
    }
    const result = await authService.uploadAvatar(req.user.userId, file);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getAddresses = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const addresses = await authService.getAddresses(req.user.userId);
    res.json({ success: true, data: { addresses } });
  } catch (error) {
    next(error);
  }
};

export const addAddress = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const addresses = await authService.addAddress(req.user.userId, req.body);
    res.status(201).json({ success: true, data: { addresses } });
  } catch (error) {
    next(error);
  }
};

export const updateAddress = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const addresses = await authService.updateAddress(
      req.user.userId,
      req.params.addressId,
      req.body,
    );
    res.json({ success: true, data: { addresses } });
  } catch (error) {
    next(error);
  }
};

export const deleteAddress = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const addresses = await authService.deleteAddress(req.user.userId, req.params.addressId);
    res.json({ success: true, data: { addresses } });
  } catch (error) {
    next(error);
  }
};

export const setDefaultAddress = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const addresses = await authService.setDefaultAddress(req.user.userId, req.params.addressId);
    res.json({ success: true, data: { addresses } });
  } catch (error) {
    next(error);
  }
};

export const submitSellerApplication = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    await authService.submitSellerApplication(req.user.userId, req.body);
    res.status(201).json({
      success: true,
      message: "Your application has been received. We'll review it within 24-48 hours.",
    });
  } catch (error) {
    next(error);
  }
};

export const getSellerApplicationStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await authService.getSellerApplicationStatus(req.user.userId);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const deleteAccount = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const scope = req.body.scope === 'shop' ? 'shop' : 'account';
    await authService.deleteOwnAccount(req.user.userId, scope, req.body.reason);
    res.json({
      success: true,
      message:
        scope === 'shop'
          ? 'Your shop is scheduled for deletion. Email support within 2 days from your account email to recover it.'
          : 'Your account is scheduled for deletion. Email support within 2 days from your account email to recover it.',
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await authService.resetPassword(req.body.token, req.body.newPassword);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const result = await authService.changePassword(
      req.user.userId,
      req.body.oldPassword,
      req.body.newPassword,
    );
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};
