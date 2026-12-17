import type { RequestHandler } from 'express';
import type { UserRole } from '@contract';
import { ApiError } from '../lib/api-error';

type StoredRole = Exclude<UserRole, 'club_admin'>;

/** Must run after `requireAuth`, which loads the role from the database row. */
export const requireRole =
  (...roles: StoredRole[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized('UNAUTHENTICATED'));
    if (!roles.includes(req.user.role)) return next(ApiError.forbidden('FORBIDDEN'));
    next();
  };
