import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './authenticate';
import { AppError } from './errorHandler';
import { User } from '../models/User';

// Re-checked from the DB on every request (same reasoning as authenticate.ts's
// role/suspension check) so an admin locking a seller's dashboard mid-session
// takes effect on their very next call, not just at their next token refresh.
// Mounted after `router.get('/status', ...)` in sellerRoutes.ts so that one
// endpoint always stays reachable — it's what lets a suspended seller's app
// load the "your dashboard is locked" screen instead of just erroring out.
export const assertSellerDashboardActive = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }
    const user = await User.findById(req.user.userId).select('sellerSuspension').lean();
    if (user?.sellerSuspension?.active) {
      throw new AppError(
        'Your seller dashboard is locked. You can still shop as a customer.',
        403,
        'SELLER_DASHBOARD_SUSPENDED',
      );
    }
    next();
  } catch (error) {
    next(error);
  }
};
