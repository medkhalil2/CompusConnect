import type { RequestHandler } from 'express';
import { User } from '../models';
import { ApiError } from '../lib/api-error';
import { verifyAccessToken } from '../lib/tokens';
import type { UserRole } from '@contract';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: { id: string; role: Exclude<UserRole, 'club_admin'> };
    }
  }
}

/**
 * Identity comes from the verified access token; the role comes from the database row, so a deleted
 * user is rejected and a demoted admin loses privileges immediately, not when the token expires.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    next(ApiError.unauthorized('UNAUTHENTICATED'));
    return;
  }
  try {
    const claims = verifyAccessToken(header.slice(7));
    const user = await User.findById(claims.sub).select('role').lean();
    if (!user) throw ApiError.unauthorized('UNAUTHENTICATED');
    req.user = { id: claims.sub, role: user.role };
    next();
  } catch (err) {
    next(err);
  }
};
