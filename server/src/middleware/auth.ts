import type { RequestHandler } from 'express';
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

/** Identity comes from the verified access token, never from a request argument. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    next(ApiError.unauthorized('UNAUTHENTICATED'));
    return;
  }
  try {
    const claims = verifyAccessToken(header.slice(7));
    req.user = { id: claims.sub, role: claims.role };
    next();
  } catch (err) {
    next(err);
  }
};
