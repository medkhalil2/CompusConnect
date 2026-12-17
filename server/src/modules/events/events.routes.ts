import { Router } from 'express';
import { requireAuth } from '../../middleware';
import { validate } from '../../middleware/validate';
import * as c from './events.controller';
import { createEventSchema, listEventsQuerySchema, updateEventSchema } from './events.schema';

/**
 * Mounted at `/api` with full paths, so `/clubs/:clubId/events` lives beside the event routes.
 * `requireAuth` is per route: a router-wide `use` would also gate every later module and unknown paths.
 */
export const eventsRouter = Router();

// `/events/mine` must precede `/events/:id`.
eventsRouter.get('/events', requireAuth, validate({ query: listEventsQuerySchema }), c.list);
eventsRouter.get('/events/mine', requireAuth, validate({ query: listEventsQuerySchema }), c.mine);
eventsRouter.get('/events/:id', requireAuth, c.get);
eventsRouter.post('/events', requireAuth, validate({ body: createEventSchema }), c.create);
eventsRouter.patch('/events/:id', requireAuth, validate({ body: updateEventSchema }), c.update);
eventsRouter.delete('/events/:id', requireAuth, c.remove);
eventsRouter.get('/clubs/:clubId/events', requireAuth, validate({ query: listEventsQuerySchema }), c.listForClub);
