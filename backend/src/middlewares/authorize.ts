import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './authenticate';
import { AppError } from './errorHandler';
import { UserRole } from '../models/User';

export const authorize = (...allowedRoles: UserRole[]) => {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    if (!allowedRoles.includes(req.user.role as UserRole)) {
      throw new AppError('Insufficient permissions', 403);
    }

    next();
  };
};
