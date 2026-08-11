import { Request, Response, NextFunction } from 'express';
import { JwtPayload } from 'jsonwebtoken';
import { verifyAccessToken } from '../utils/auth';
import { AppError } from './errorHandler';
import { User } from '../models/User';
import { buildSuspensionMessage } from '../utils/suspensionService';

export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
    role: string;
  };
}

// How "last seen" is allowed to lag reality — writing lastActiveAt on
// literally every request would mean a DB write per API call from every
// signed-in user, for a signal that only ever needs day-level granularity
// (7/10/20/30-day activity windows). This keeps it to at most one write
// per user every 10 minutes of continuous use.
const ACTIVITY_UPDATE_THROTTLE_MS = 10 * 60 * 1000;

export const authenticate = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Access token required', 401);
    }

    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      throw new AppError('Invalid or expired access token', 401);
    }

    const userId = (decoded as JwtPayload).userId;

    // Re-checked from the DB on every request (not just at login/token-issue
    // time) so an admin suspending, deleting, or changing the role of
    // someone mid-session takes effect on their very next API call, instead
    // of only once their token naturally expires. In particular, `role` is
    // read from the DB — never trusted from the JWT claim — because the
    // token keeps whatever role it was issued with; without this, a demoted
    // admin's still-valid old token would keep passing `authorize('admin')`
    // checks until it happened to be refreshed.
    const dbUser = await User.findById(userId)
      .select('isDeleted suspension role lastActiveAt')
      .lean();
    if (!dbUser) {
      throw new AppError('Invalid or expired access token', 401);
    }
    if (dbUser.isDeleted) {
      throw new AppError('This account is no longer available.', 403, 'ACCOUNT_DELETED');
    }
    if (dbUser.suspension?.active && new Date(dbUser.suspension.endsAt) > new Date()) {
      throw new AppError(buildSuspensionMessage(dbUser.suspension), 403, 'ACCOUNT_SUSPENDED');
    }

    req.user = {
      userId,
      email: (decoded as JwtPayload).email,
      role: dbUser.role,
    };

    // Fire-and-forget: this is the real "last used the app" signal (see
    // models/User.ts), and must never slow down or fail the actual request
    // it's piggybacking on.
    const now = Date.now();
    if (
      !dbUser.lastActiveAt ||
      now - new Date(dbUser.lastActiveAt).getTime() > ACTIVITY_UPDATE_THROTTLE_MS
    ) {
      User.updateOne({ _id: userId }, { $set: { lastActiveAt: new Date(now) } }).catch((err) => {
        console.error('authenticate: failed to update lastActiveAt', err);
      });
    }

    next();
  } catch (error) {
    next(error);
  }
};
