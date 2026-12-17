import type { Request } from 'express';
import { Router } from 'express';
import { requireAuth, requireClubRole } from '../../middleware';
import { validate } from '../../middleware/validate';
import * as c from './clubs.controller';
import { createClubSchema, listClubsQuerySchema, updateClubSchema, updateMemberSchema } from './clubs.schema';

/**
 * Mounted at `/api` with full paths. `requireAuth` is per route, as in the events module.
 * Edit/delete authorization lives in the service: it also admits the creator of an unapproved club, who holds no membership yet.
 * Approving a *club* (`PATCH /api/admin/clubs/:id/approval`) is an admin route and lives elsewhere.
 */
export const clubsRouter = Router();

const clubId = (req: Request) => String(req.params['id']);

clubsRouter.get('/clubs', requireAuth, validate({ query: listClubsQuerySchema }), c.list);
clubsRouter.get('/me/clubs', requireAuth, c.mine);
clubsRouter.get('/clubs/:id', requireAuth, c.get);
clubsRouter.post('/clubs', requireAuth, validate({ body: createClubSchema }), c.create);
clubsRouter.patch('/clubs/:id', requireAuth, validate({ body: updateClubSchema }), c.update);
clubsRouter.delete('/clubs/:id', requireAuth, c.remove);

clubsRouter.post('/clubs/:id/join', requireAuth, c.join);
clubsRouter.delete('/clubs/:id/join', requireAuth, c.leave);
clubsRouter.get('/clubs/:id/members', requireAuth, requireClubRole(clubId, 'member'), c.members);
clubsRouter.get('/clubs/:id/members/pending', requireAuth, requireClubRole(clubId, 'officer'), c.pending);
clubsRouter.patch(
  '/clubs/:id/members/:membershipId',
  requireAuth,
  requireClubRole(clubId, 'officer'),
  validate({ body: updateMemberSchema }),
  c.decide,
);
