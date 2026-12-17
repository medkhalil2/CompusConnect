import type { Request, RequestHandler, Response } from 'express';
import * as service from './admin.service';
import type { ApprovalInput, AuditQuery, BroadcastInput, PageQuery, RoleInput, UsersQuery } from './admin.schema';

/** `requireAuth` and `requireRole('admin')` run first on every route, so the actor is always the token's. */
const admin = (req: Request): service.Admin => req.user!;
const idParam = (req: Request): string => String(req.params['id']);

export const stats: RequestHandler = async (_req, res) => {
  res.json(await service.getStats());
};

export const pendingClubs: RequestHandler = async (req, res) => {
  res.json(await service.listPendingClubs(req.query as PageQuery, admin(req)));
};

export const decideClub: RequestHandler = async (req, res) => {
  res.json(await service.decideClub(idParam(req), req.body as ApprovalInput, admin(req)));
};

export const audit: RequestHandler = async (req, res) => {
  res.json(await service.listAudit(req.query as AuditQuery));
};

export const users: RequestHandler = async (req, res) => {
  res.json(await service.listUsers(req.query as UsersQuery));
};

export const setRole: RequestHandler = async (req, res) => {
  res.json(await service.setUserRole(idParam(req), (req.body as RoleInput).role, admin(req)));
};

export const broadcast: RequestHandler = async (req, res) => {
  res.status(201).json(await service.broadcast(req.body as BroadcastInput, admin(req)));
};

/** Once the first byte is out the JSON error handler cannot answer, so a failure mid-stream aborts the connection instead. */
const csv =
  (filename: string, run: (out: Response) => Promise<void>): RequestHandler =>
  async (_req, res) => {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    try {
      await run(res);
    } catch (err) {
      console.error('csv export failed', err);
      res.destroy(err instanceof Error ? err : undefined);
    }
  };

export const usersCsv = csv('users.csv', service.exportUsersCsv);
export const eventsCsv = csv('events.csv', service.exportEventsCsv);
