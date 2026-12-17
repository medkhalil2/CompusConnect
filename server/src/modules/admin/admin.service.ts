import type { Writable } from 'node:stream';
import { once } from 'node:events';
import type { Types } from 'mongoose';
import type { AdminStatsDto, AnnouncementDto, AuditLogDto, ClubDto, PaginatedDto, UserDto, UserRole } from '@contract';
import { ApiError } from '../../lib/api-error';
import { Announcement, AuditLog, Club, Event, Membership, Registration, User } from '../../models';
import { createAnnouncement } from '../announcements/announcements.service';
import { recordAuditAs, type AuditCategory } from '../audit/audit.service';
import { toClubDtos, type ClubRecord } from '../clubs/clubs.service';
import { notify } from '../notifications/notifications.service';
import type { ApprovalInput, AuditQuery, BroadcastInput, PageQuery, UsersQuery } from './admin.schema';

type StoredRole = Exclude<UserRole, 'club_admin'>;
export interface Admin {
  id: string;
  role: StoredRole;
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const OBJECT_ID = /^[0-9a-f]{24}$/i;
const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);

/** Counts, clamps and reports the page actually served. */
async function paginate<T, R>(
  q: PageQuery,
  count: () => Promise<number>,
  fetch: (skip: number, limit: number) => Promise<R[]>,
  map: (rows: R[]) => T[] | Promise<T[]>,
): Promise<PaginatedDto<T>> {
  const limit = clamp(q.limit ?? DEFAULT_LIMIT, 1, MAX_LIMIT);
  const total = await count();
  const totalPages = Math.ceil(total / limit);
  const page = clamp(q.page ?? 1, 1, Math.max(1, totalPages));
  const rows = await fetch((page - 1) * limit, limit);
  return { data: await map(rows), total, page, limit, totalPages };
}

// ---------------------------------------------------------------- stats

export async function getStats(): Promise<AdminStatsDto> {
  const now = new Date();
  const [events, totalUsers, totalClubs, pendingClubs, totalAnnouncements, totalRegistrations] = await Promise.all([
    // One pass over events: total, and published events that have not started yet.
    Event.aggregate<{ total: number; upcoming: number }>([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          upcoming: { $sum: { $cond: [{ $and: [{ $eq: ['$status', 'published'] }, { $gte: ['$startDate', now] }] }, 1, 0] } },
        },
      },
    ]),
    User.countDocuments({}),
    Club.countDocuments({}),
    Club.countDocuments({ approvalStatus: 'pending' }),
    Announcement.countDocuments({}),
    // A cancelled registration is not a registration.
    Registration.countDocuments({ status: { $in: ['confirmed', 'waitlisted'] } }),
  ]);
  return {
    totalUsers,
    totalEvents: events[0]?.total ?? 0,
    upcomingEvents: events[0]?.upcoming ?? 0,
    totalClubs,
    pendingClubs,
    totalAnnouncements,
    totalRegistrations,
  };
}

// ---------------------------------------------------------------- audit

interface AuditRecord {
  _id: Types.ObjectId;
  actorId: Types.ObjectId;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  category: AuditCategory;
  createdAt: Date;
}

// Audit rows are written after the change commits, and a failed write is logged, never thrown (see `recordAuditAs`):
// the admin gets the 2xx for a change that took effect. Writing the row first would instead record changes that
// then fail, and a retry of a committed change cannot re-record it (it is a no-op / NOT_PENDING).
const audit = recordAuditAs;

export async function listAudit(q: AuditQuery): Promise<PaginatedDto<AuditLogDto>> {
  const filter = q.category ? { category: q.category } : {};
  return paginate(
    q,
    () => AuditLog.countDocuments(filter),
    (skip, limit) => AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean<AuditRecord[]>(),
    (rows) =>
      rows.map((r) => ({
        id: String(r._id),
        actorId: String(r.actorId),
        actorName: r.actorName,
        action: r.action,
        targetType: r.targetType,
        targetId: r.targetId,
        summary: r.summary,
        category: r.category,
        createdAt: r.createdAt.toISOString(),
      })),
  );
}

// ---------------------------------------------------------------- club approval

export async function listPendingClubs(q: PageQuery, admin: Admin): Promise<PaginatedDto<ClubDto>> {
  const filter = { approvalStatus: 'pending' };
  return paginate(
    q,
    () => Club.countDocuments(filter),
    (skip, limit) => Club.find(filter).sort({ createdAt: 1, _id: 1 }).skip(skip).limit(limit).lean<ClubRecord[]>(),
    (rows) => toClubDtos(rows, admin),
  );
}

/** A malformed id and a missing club answer the same way. */
async function failedDecision(id: string): Promise<never> {
  if (!(await Club.exists({ _id: id }))) throw ApiError.notFound('NOT_FOUND', 'Club not found');
  throw ApiError.conflict('NOT_PENDING', 'This club has already been decided');
}

export async function decideClub(id: string, input: ApprovalInput, admin: Admin): Promise<ClubDto> {
  if (!OBJECT_ID.test(id)) throw ApiError.notFound('NOT_FOUND', 'Club not found');

  if (input.status === 'rejected') {
    const club = await Club.findOneAndUpdate(
      { _id: id, approvalStatus: 'pending' },
      { $set: { approvalStatus: 'rejected', rejectionReason: input.reason } },
      { new: true },
    ).lean<ClubRecord>();
    if (!club) return failedDecision(id);
    await notify([String(club.createdBy)], {
      type: 'system',
      title: 'Club not approved',
      message: `${club.name} was not approved: ${input.reason}. Edit the club and resubmit it for review.`,
      data: { clubId: String(club._id), status: 'rejected' },
    });
    await audit(admin.id, 'club.reject', { type: 'club', id }, `Rejected club "${club.name}": ${input.reason}`, 'governance');
    return (await toClubDtos([club], admin))[0]!;
  }

  // Claim first: the status change and the creator's seat in `memberCount` are one atomic update, and only the
  // request that moves the club out of `pending` gets it. The membership row is written after, so the counter is
  // never below the rows it counts.
  const club = await Club.findOneAndUpdate(
    { _id: id, approvalStatus: 'pending' },
    { $set: { approvalStatus: 'approved' }, $unset: { rejectionReason: 1 }, $inc: { memberCount: 1 } },
    { new: true },
  ).lean<ClubRecord>();
  if (!club) return failedDecision(id);
  let president;
  try {
    president = await Membership.create({ clubId: club._id, userId: club.createdBy, role: 'president', status: 'active' });
  } catch (err) {
    // Return the claim: the club goes back to the queue rather than sitting approved with no president.
    await Club.updateOne({ _id: club._id, approvalStatus: 'approved' }, { $set: { approvalStatus: 'pending' }, $inc: { memberCount: -1 } });
    throw err;
  }
  // As in `join`: a delete landing between the claim and the insert has already swept the club's memberships, so
  // this row would be an orphan presidency that blocks the creator's account deletion for good.
  if (!(await Club.exists({ _id: club._id }))) {
    await Membership.deleteOne({ _id: president._id });
    throw ApiError.notFound('NOT_FOUND', 'Club not found');
  }
  await notify([String(club.createdBy)], {
    type: 'system',
    title: 'Club approved',
    message: `${club.name} was approved. You are its president.`,
    data: { clubId: String(club._id), status: 'approved' },
  });
  await audit(admin.id, 'club.approve', { type: 'club', id }, `Approved club "${club.name}"`, 'governance');
  return (await toClubDtos([club], admin))[0]!;
}

// ---------------------------------------------------------------- users and roles

interface UserRecord {
  _id: Types.ObjectId;
  email: string;
  firstName: string;
  lastName: string;
  role: StoredRole;
  avatarUrl?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Picks fields one by one: a lean user row also carries `preferences`. */
function mapUser(u: UserRecord): UserDto {
  return {
    id: String(u._id),
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    role: u.role,
    ...(u.avatarUrl != null && { avatarUrl: u.avatarUrl }),
    createdAt: u.createdAt.toISOString(),
    updatedAt: u.updatedAt.toISOString(),
  };
}

export async function listUsers(q: UsersQuery): Promise<PaginatedDto<UserDto>> {
  const filter = q.role ? { role: q.role } : {};
  return paginate(
    q,
    () => User.countDocuments(filter),
    (skip, limit) => User.find(filter).sort({ createdAt: 1, _id: 1 }).skip(skip).limit(limit).lean<UserRecord[]>(),
    (rows) => rows.map(mapUser),
  );
}

const RANK: Record<StoredRole, number> = { student: 0, faculty: 1, admin: 2 };

export async function setUserRole(id: string, role: StoredRole, admin: Admin): Promise<UserDto> {
  const notFound = () => ApiError.notFound('NOT_FOUND', 'User not found');
  if (!OBJECT_ID.test(id)) throw notFound();
  const user = await User.findById(id).lean<UserRecord>();
  if (!user) throw notFound();
  if (user.role === role) return mapUser(user);
  const lastAdmin = () => ApiError.conflict('LAST_ADMIN', 'The platform must keep at least one admin');
  // Write-free refusal for the ordinary case: a sole admin's row is never touched.
  if (user.role === 'admin' && (await User.countDocuments({ role: 'admin' })) <= 1) throw lastAdmin();

  // The filter on the role we read makes the write a compare-and-set: a concurrent change makes it match nothing.
  const swap = (from: StoredRole, to: StoredRole) => User.findOneAndUpdate({ _id: id, role: from }, { $set: { role: to } }, { new: true }).lean<UserRecord>();
  const updated = await swap(user.role, role);
  if (!updated) throw ApiError.conflict('ROLE_CHANGED', "The user's role changed while you were updating it; try again");

  if (user.role === 'admin') {
    // Backstop for concurrent revocations the pre-check above could not see: demote, then count; whichever
    // request counts zero puts its admin back. There is no transaction on a standalone MongoDB, so in that
    // race alone there is a brief admin-less window.
    if ((await User.countDocuments({ role: 'admin' })) === 0) {
      if (!(await swap(role, 'admin'))) console.error('LAST_ADMIN restore missed: the role changed concurrently; the platform may have no admin', { userId: id });
      throw lastAdmin();
    }
  }

  const granted = RANK[role] > RANK[user.role];
  await audit(
    admin.id,
    granted ? 'user.role.grant' : 'user.role.revoke',
    { type: 'user', id },
    `${granted ? 'Granted' : 'Revoked'} ${user.email}: ${user.role} to ${role}`,
    'iam',
  );
  return mapUser(updated);
}

// ---------------------------------------------------------------- broadcast

/** Reuses the announcement path, which fans out in-app notifications to every user in batches. Delivery is in-app only. */
export async function broadcast(input: BroadcastInput, admin: Admin): Promise<AnnouncementDto> {
  const a = await createAnnouncement({ ...input, priority: input.type === 'emergency' ? 'urgent' : 'normal' }, admin);
  await audit(admin.id, 'announcement.broadcast', { type: 'announcement', id: a.id }, `Broadcast ${input.type} announcement "${a.title}"`, 'broadcast');
  return a;
}

// ---------------------------------------------------------------- CSV export

/** RFC 4180 quoting; a leading formula character is defused so a spreadsheet will not execute user-supplied text. */
export function csvCell(value: unknown): string {
  if (value == null) return '';
  let s = value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

interface RowCursor<T> extends AsyncIterable<T> {
  close(): Promise<unknown>;
}

/** A client that disconnects destroys `out`, which never emits `drain`; `close` aborts the wait so the cursor is released. */
async function streamCsv<T>(out: Writable, header: string[], cursor: RowCursor<T>, toRow: (r: T) => unknown[]): Promise<void> {
  const ac = new AbortController();
  const onClose = () => ac.abort();
  out.once('close', onClose);
  const write = async (cells: unknown[]) => {
    if (!out.write(cells.map(csvCell).join(',') + '\r\n')) await once(out, 'drain', { signal: ac.signal });
  };
  try {
    await write(header);
    for await (const row of cursor) await write(toRow(row));
    out.end();
  } catch (err) {
    if (!ac.signal.aborted) throw err; // an aborted download is not an error
  } finally {
    out.off('close', onClose);
    await cursor.close();
  }
}

export function exportUsersCsv(out: Writable): Promise<void> {
  const cursor = User.find({}).select('email firstName lastName role createdAt').sort({ createdAt: 1, _id: 1 }).lean<UserRecord[]>().cursor();
  return streamCsv(out, ['id', 'email', 'firstName', 'lastName', 'role', 'createdAt'], cursor, (u) => [u._id, u.email, u.firstName, u.lastName, u.role, u.createdAt]);
}

interface EventCsvRecord {
  _id: Types.ObjectId;
  title: string;
  category: string;
  status: string;
  startDate: Date;
  endDate: Date;
  location: string;
  organizerName: string;
  clubName?: string | null;
  currentRegistrations: number;
  maxCapacity?: number | null;
}

export function exportEventsCsv(out: Writable): Promise<void> {
  const cursor = Event.find({})
    .select('title category status startDate endDate location organizerName clubName currentRegistrations maxCapacity')
    .sort({ startDate: 1, _id: 1 })
    .lean<EventCsvRecord[]>()
    .cursor();
  return streamCsv(
    out,
    ['id', 'title', 'category', 'status', 'startDate', 'endDate', 'location', 'organizerName', 'clubName', 'currentRegistrations', 'maxCapacity'],
    cursor,
    (e) => [e._id, e.title, e.category, e.status, e.startDate, e.endDate, e.location, e.organizerName, e.clubName, e.currentRegistrations, e.maxCapacity],
  );
}
