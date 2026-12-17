import { Router } from 'express';
import { ipKeyGenerator, MemoryStore, rateLimit } from 'express-rate-limit';
import { ApiError } from '../../lib/api-error';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as c from './auth.controller';
import { loginSchema, passwordSchema, profileSchema, registerSchema } from './auth.schema';

/**
 * One store per limiter: express-rate-limit rejects a store shared across limiters (ERR_ERL_STORE_REUSE).
 * Exported so tests can `resetAll()` instead of depending on execution order.
 */
export const loginLimiterStore = new MemoryStore();
export const passwordLimiterStore = new MemoryStore();

/** 10 failed logins per 15 minutes per IP + email; successful logins do not count. */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  store: loginLimiterStore,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  // Runs after validate(), so req.body.email is already trimmed and lowercased.
  keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '')}|${String(req.body?.email ?? '')}`,
  handler: (_req, _res, next) => next(new ApiError(429, 'RATE_LIMITED', 'Too many failed login attempts; try again later')),
});

/** Caps wrong-current-password guesses per authenticated user, so a stolen access token cannot brute-force it. */
const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  store: passwordLimiterStore,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `password|${req.user!.id}`,
  handler: (_req, _res, next) => next(new ApiError(429, 'RATE_LIMITED', 'Too many failed attempts; try again later')),
});

/** Express 5 forwards rejected promises from async handlers to the error handler. */
export const authRouter = Router();

authRouter.post('/register', validate({ body: registerSchema }), c.register);
authRouter.post('/login', validate({ body: loginSchema }), loginLimiter, c.login);
authRouter.post('/refresh', c.refresh);
authRouter.post('/logout', c.logout);
authRouter.get('/me', requireAuth, c.me);
authRouter.patch('/profile', requireAuth, validate({ body: profileSchema }), c.updateProfile);
authRouter.patch('/password', requireAuth, validate({ body: passwordSchema }), passwordLimiter, c.changePassword);
authRouter.delete('/account', requireAuth, c.deleteAccount);
