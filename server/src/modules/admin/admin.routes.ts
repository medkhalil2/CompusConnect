import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware';
import { validate } from '../../middleware/validate';
import * as c from './admin.controller';
import { approvalSchema, auditQuerySchema, broadcastSchema, pageQuerySchema, roleSchema, usersQuerySchema } from './admin.schema';

/** Mounted at `/api/admin`: the gate below covers every route in this file, so none can be added ungated. */
export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));

adminRouter.get('/stats', c.stats);
adminRouter.get('/clubs/pending', validate({ query: pageQuerySchema }), c.pendingClubs);
adminRouter.patch('/clubs/:id/approval', validate({ body: approvalSchema }), c.decideClub);
adminRouter.get('/audit', validate({ query: auditQuerySchema }), c.audit);
adminRouter.get('/users', validate({ query: usersQuerySchema }), c.users);
adminRouter.patch('/users/:id/role', validate({ body: roleSchema }), c.setRole);
adminRouter.post('/broadcast', validate({ body: broadcastSchema }), c.broadcast);
adminRouter.get('/export/users.csv', c.usersCsv);
adminRouter.get('/export/events.csv', c.eventsCsv);
