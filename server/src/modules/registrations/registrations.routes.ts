import { Router } from 'express';
import { requireAuth } from '../../middleware';
import { validate } from '../../middleware/validate';
import * as c from './registrations.controller';
import { checkInSchema } from './registrations.schema';

/** Mounted at `/api` with full paths, beside the event routes it extends. */
export const registrationsRouter = Router();

registrationsRouter.post('/events/:id/register', requireAuth, c.register);
registrationsRouter.delete('/events/:id/register', requireAuth, c.cancel);
registrationsRouter.get('/me/registrations', requireAuth, c.mine);
registrationsRouter.post('/events/:id/check-in', requireAuth, validate({ body: checkInSchema }), c.checkIn);
registrationsRouter.get('/events/:id/registrations', requireAuth, c.listForEvent);
