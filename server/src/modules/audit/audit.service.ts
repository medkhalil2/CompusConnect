import { AuditLog, User } from '../../models';
import type { AUDIT_CATEGORIES } from '../../models/audit-log.model';

export type AuditCategory = (typeof AUDIT_CATEGORIES)[number];

/** Resolves the actor's display name from the user row, then records. Never throws: a lookup failure falls back to the id. */
export async function recordAuditAs(
  actorId: string,
  action: string,
  target: { type: string; id: string },
  summary: string,
  category: AuditCategory,
): Promise<void> {
  let name = actorId;
  try {
    const u = await User.findById(actorId).select('firstName lastName').lean();
    if (u) name = `${u.firstName} ${u.lastName}`;
  } catch (err) {
    console.error('audit actor lookup failed', err);
  }
  await recordAudit({ id: actorId, name }, action, target, summary, category);
}

/**
 * Appends an audit row. A failed write is logged and swallowed: the privileged mutation has already
 * been committed (there are no transactions on a standalone MongoDB), so reporting a 500 for it
 * would tell the client the action did not happen when it did.
 */
export async function recordAudit(
  actor: { id: string; name: string },
  action: string,
  target: { type: string; id: string },
  summary: string,
  category: AuditCategory,
): Promise<void> {
  try {
    await AuditLog.create({
      actorId: actor.id,
      actorName: actor.name,
      action,
      targetType: target.type,
      targetId: target.id,
      summary,
      category,
    });
  } catch (err) {
    console.error('audit write failed', { action, targetType: target.type, targetId: target.id, err });
  }
}
