import { z } from 'zod';
import { AUDIT_CATEGORIES } from '../../models/audit-log.model';
import { STORED_ROLES } from '../../models/user.model';

const page = { page: z.coerce.number().int().optional(), limit: z.coerce.number().int().optional() };

// Out-of-range pagination values are clamped by the service, not rejected.
export const pageQuerySchema = z.object(page);
export const auditQuerySchema = z.object({ ...page, category: z.enum(AUDIT_CATEGORIES).optional() });
export const usersQuerySchema = z.object({ ...page, role: z.enum(STORED_ROLES).optional() });

export const approvalSchema = z
  .object({ status: z.enum(['approved', 'rejected']), reason: z.string().trim().min(1).max(500).optional() })
  .superRefine((b, ctx) => {
    if (b.status === 'rejected' && !b.reason) ctx.addIssue({ code: 'custom', path: ['reason'], message: 'A reason is required to reject a club' });
  });

/** `club_admin` is not in `STORED_ROLES`, so it cannot be granted. */
export const roleSchema = z.object({ role: z.enum(STORED_ROLES) });

export const broadcastSchema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(10000),
  type: z.enum(['global', 'emergency']),
});

export type PageQuery = z.infer<typeof pageQuerySchema>;
export type AuditQuery = z.infer<typeof auditQuerySchema>;
export type UsersQuery = z.infer<typeof usersQuerySchema>;
export type RoleInput = z.infer<typeof roleSchema>;
export type ApprovalInput = z.infer<typeof approvalSchema>;
export type BroadcastInput = z.infer<typeof broadcastSchema>;
