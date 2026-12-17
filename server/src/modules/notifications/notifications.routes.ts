import { Router } from 'express';
import { requireAuth } from '../../middleware';
import { validate } from '../../middleware/validate';
import * as c from './notifications.controller';
import { listNotificationsQuerySchema, updatePreferencesSchema } from './notifications.schema';

/** Mounted at `/api` with full paths. `requireAuth` is per route so it cannot gate later modules. */
export const notificationsRouter = Router();

notificationsRouter.get('/notifications', requireAuth, validate({ query: listNotificationsQuerySchema }), c.list);
notificationsRouter.get('/notifications/unread', requireAuth, c.unread);
notificationsRouter.patch('/notifications/read-all', requireAuth, c.markAllRead);
notificationsRouter.patch('/notifications/:id/read', requireAuth, c.markRead);
notificationsRouter.delete('/notifications/:id', requireAuth, c.remove);
notificationsRouter.get('/me/preferences', requireAuth, c.getPreferences);
notificationsRouter.patch('/me/preferences', requireAuth, validate({ body: updatePreferencesSchema }), c.updatePreferences);
