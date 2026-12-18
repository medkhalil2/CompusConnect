import './db/plugins';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { env } from './config/env';
import { ApiError } from './lib/api-error';
import { errorHandler } from './middleware/error-handler';
import { authRouter } from './modules/auth/auth.routes';
import { clubsRouter } from './modules/clubs/clubs.routes';
import { eventsRouter } from './modules/events/events.routes';
import { registrationsRouter } from './modules/registrations/registrations.routes';
import { announcementsRouter } from './modules/announcements/announcements.routes';
import { notificationsRouter } from './modules/notifications/notifications.routes';
import { adminRouter } from './modules/admin/admin.routes';

export function createApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  // Behind nginx every client shares the proxy's address unless this is set, which would put all users in one
  // login rate-limit bucket.
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet());
  app.use(cookieParser());
  app.use(express.json({ limit: '200kb' }));

  app.get('/api/health', (_req, res) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({ status: connected ? 'ok' : 'degraded', db: connected ? 'connected' : 'disconnected' });
  });

  // Domain modules mount here and compose `requireAuth`, `requireRole`, `requireClubRole` from ./middleware.
  const api = express.Router();
  api.use('/auth', authRouter);
  api.use(eventsRouter);
  api.use(clubsRouter);
  api.use(registrationsRouter);
  api.use(announcementsRouter);
  api.use(notificationsRouter);
  api.use('/admin', adminRouter);
  app.use('/api', api);

  app.use((_req, _res, next) => next(ApiError.notFound('NOT_FOUND', 'Route not found')));
  app.use(errorHandler);
  return app;
}
