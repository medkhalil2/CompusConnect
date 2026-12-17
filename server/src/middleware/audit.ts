import type { Request, RequestHandler, Response } from 'express';
import { recordAuditAs, type AuditCategory } from '../modules/audit/audit.service';

export interface AuditEntry {
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  category: AuditCategory;
}

/**
 * Records an audit row once the response has finished with a 2xx status; failed requests change
 * nothing and are not audited. Mount after `requireAuth` so the actor is the verified caller.
 */
export const audit =
  (describe: (req: Request, res: Response) => AuditEntry): RequestHandler =>
  (req, res, next) => {
    res.on('finish', () => {
      if (!req.user || res.statusCode < 200 || res.statusCode >= 300) return;
      const actorId = req.user.id;
      void (async () => {
        const entry = describe(req, res);
        await recordAuditAs(actorId, entry.action, { type: entry.targetType, id: entry.targetId }, entry.summary, entry.category);
      })().catch((err: unknown) => console.error('audit failed', err));
    });
    next();
  };
