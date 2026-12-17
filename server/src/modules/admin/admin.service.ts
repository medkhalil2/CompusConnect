import type { Writable } from 'node:stream';
import { once } from 'node:events';
import type { Types } from 'mongoose';
import type { AdminStatsDto, AnnouncementDto, AuditLogDto, ClubDto, PaginatedDto, UserDto, UserRole } from '@contract';
import { ApiError } from '../../lib/api-error';
import { Announcement, AuditLog, Club, Event, Membership, Registration, User } from '../../models';
import { createAnnouncement } from '../announcements/announcements.service';
import { recordAudit, type AuditCategory } from '../audit/audit.service';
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

async function audit(actorId: string, action: string, target: { type: string; id: string }, summary: string, category: AuditCategory): Promise<void> {
  const u = await User.findById(actorId).select('firstName lastName').lean();
  await recordAudit({ id: actorId, name: u ? `${u.firstName} ${u.lastName}` : actorId }, action, target, summary, category);
}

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
  try {
    await Membership.create({ clubId: club._id, userId: club.createdBy, role: 'president', status: 'active' });
  } catch (err) {
    // Return the claim: the club goes back to the queue rather than sitting approved with no president.
    await Club.updateOne({ _id: club._id, approvalStatus: 'approved' }, { $set: { approvalStatus: 'pending' }, $inc: { memberCount: -1 } });
    throw err;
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

  // The filter on the role we read makes the write a compare-and-set: a concurrent change makes it match nothing.
  const swap = (from: StoredRole, to: StoredRole) => User.findOneAndUpdate({ _id: id, role: from }, { $set: { role: to } }, { new: true }).lean<UserRecord>();
  const updated = await swap(user.role, role);
  if (!updated) throw ApiError.conflict('ROLE_CHANGED', "The user's role changed while you were updating it; try again");

  if (user.role === 'admin') {
    // Demote first, then count: of two admins stepping down at once, whichever counts zero puts its admin back
    // (same claim-then-verify shape as a sole president leaving a club). There is no transaction on a standalone
    // MongoDB, so the platform can be admin-less for the instant between the two writes; it can never stay so.
    if ((await User.countDocuments({ role: 'admin' })) === 0) {
      await swap(role, 'admin');
      throw ApiError.conflict('LAST_ADMIN', 'The platform must keep at least one admin');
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

async function streamCsv(out: Writable, header: string[], rows: AsyncIterable<unknown[]>): Promise<void> {
  const write = async (cells: unknown[]) => {
    if (!out.write(cells.map(csvCell).join(',') + '\r\n')) await once(out, 'drain');
  };
  await write(header);
  for await (const row of rows) await write(row);
  out.end();
}

async function* mapRows<T>(cursor: AsyncIterable<T>, toRow: (r: T) => unknown[]): AsyncGenerator<unknown[]> {
  for await (const r of cursor) yield toRow(r);
}

export function exportUsersCsv(out: Writable): Promise<void> {
  const cursor = User.find({}).select('email firstName lastName role createdAt').sort({ createdAt: 1, _id: 1 }).lean<UserRecord[]>().cursor();
  return streamCsv(out, ['id', 'email', 'firstName', 'lastName', 'role', 'createdAt'], mapRows(cursor, (u) => [u._id, u.email, u.firstName, u.lastName, u.role, u.createdAt]));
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
    mapRows(cursor, (e) => [e._id, e.title, e.category, e.status, e.startDate, e.endDate, e.location, e.organizerName, e.clubName, e.currentRegistrations, e.maxCapacity]),
  );
}
