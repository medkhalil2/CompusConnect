import { Router } from 'express';
import { requireAuth } from '../../middleware';
import { validate } from '../../middleware/validate';
import * as c from './announcements.controller';
import { createAnnouncementSchema, listAnnouncementsQuerySchema, updateAnnouncementSchema } from './announcements.schema';

/** Mounted at `/api` with full paths. `requireAuth` is per route so it cannot gate later modules. */
export const announcementsRouter = Router();

announcementsRouter.get('/announcements', requireAuth, validate({ query: listAnnouncementsQuerySchema }), c.list);
announcementsRouter.get('/announcements/:id', requireAuth, c.get);
announcementsRouter.post('/announcements', requireAuth, validate({ body: createAnnouncementSchema }), c.create);
announcementsRouter.patch('/announcements/:id', requireAuth, validate({ body: updateAnnouncementSchema }), c.update);
announcementsRouter.delete('/announcements/:id', requireAuth, c.remove);
announcementsRouter.get('/clubs/:clubId/announcements', requireAuth, validate({ query: listAnnouncementsQuerySchema }), c.listForClub);
