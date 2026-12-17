import type { Request, RequestHandler } from 'express';
import type { MemberRole } from '@contract';
import { ApiError } from '../lib/api-error';
import { Membership } from '../models';

/** Strict 24-hex check; `Types.ObjectId.isValid` also accepts any 12-character string. */
const OBJECT_ID = /^[0-9a-f]{24}$/i;

/** Only `active` memberships confer a club role; pending and rejected rows grant nothing. */
export async function getClubRoles(userId: string): Promise<Record<string, MemberRole>> {
  const rows = await Membership.find({ userId, status: 'active' }).select('clubId role').lean();
  return Object.fromEntries(rows.map((m) => [String(m.clubId), m.role as MemberRole]));
}

/** president outranks officer outranks member: a higher role satisfies a requirement for a lower one. */
const RANK: Record<MemberRole, number> = { member: 1, officer: 2, president: 3 };

/**
 * Passes a platform `admin`, or a user holding one of `roles` in the club via an active membership.
 * An id that is not an ObjectId is 404 for every caller, so id shape reveals nothing about existence.
 */
export const requireClubRole =
  (clubIdFrom: (req: Request) => string, ...roles: MemberRole[]): RequestHandler =>
  async (req, _res, next) => {
    try {
      if (!req.user) throw ApiError.unauthorized('UNAUTHENTICATED');
      const clubId = clubIdFrom(req);
      if (typeof clubId !== 'string' || !OBJECT_ID.test(clubId)) throw ApiError.notFound('NOT_FOUND', 'Club not found');
      if (req.user.role !== 'admin') {
        const m = await Membership.findOne({ clubId, userId: req.user.id, status: 'active' }).select('role').lean();
        const needed = Math.min(...roles.map((r) => RANK[r]));
        if (!m || RANK[m.role as MemberRole] < needed) throw ApiError.forbidden('FORBIDDEN');
      }
      next();
    } catch (err) {
      next(err);
    }
  };
