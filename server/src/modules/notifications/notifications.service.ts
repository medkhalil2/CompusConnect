import type { Types } from 'mongoose';
import type { NotificationDto, NotificationPreferencesDto, NotificationType, PaginatedDto } from '@contract';
import { ApiError } from '../../lib/api-error';
import { Membership, Notification, Registration, User } from '../../models';
import { emitToUser } from '../../realtime/socket';

/** What a caller supplies; the service owns recipient, read state and timestamps. */
export type NotificationInput = Omit<NotificationDto, 'id' | 'userId' | 'isRead' | 'readAt' | 'createdAt'>;

interface NotificationRecord {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown> | null;
  isRead?: boolean | null;
  readAt?: Date | null;
  createdAt: Date;
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
/** Recipients are processed in slices of this size, so a fan-out to every user never holds them all in memory. */
const BATCH = 500;
const OBJECT_ID = /^[0-9a-f]{24}$/i;
const notFound = () => ApiError.notFound('NOT_FOUND', 'Notification not found');
const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);

/** Picks fields one by one: spreading a lean document would leak `_id` and `__v`. */
function mapNotification(x: NotificationRecord): NotificationDto {
  return {
    id: String(x._id),
    userId: String(x.userId),
    type: x.type,
    title: x.title,
    message: x.message,
    ...(x.data != null && { data: x.data }),
    isRead: x.isRead ?? false,
    ...(x.readAt != null && { readAt: x.readAt.toISOString() }),
    createdAt: x.createdAt.toISOString(),
  };
}

// Every query below carries `userId` from the access token: one user can never read, count or change another's rows.

export async function listNotifications(userId: string, q: { page?: number; limit?: number }): Promise<PaginatedDto<NotificationDto>> {
  const limit = clamp(q.limit ?? DEFAULT_LIMIT, 1, MAX_LIMIT);
  const total = await Notification.countDocuments({ userId });
  const totalPages = Math.ceil(total / limit);
  // The page reported is the page served, so an out-of-range request is distinguishable from "no results".
  const page = clamp(q.page ?? 1, 1, Math.max(1, totalPages));
  const rows = await Notification.find({ userId })
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean<NotificationRecord[]>();
  return { data: rows.map(mapNotification), total, page, limit, totalPages };
}

export async function unreadCount(userId: string): Promise<number> {
  return Notification.countDocuments({ userId, isRead: false });
}

export async function markRead(userId: string, id: string): Promise<NotificationDto> {
  if (!OBJECT_ID.test(id)) throw notFound();
  // Only an unread row is written, so re-marking keeps the original `readAt`.
  const marked = await Notification.findOneAndUpdate({ _id: id, userId, isRead: false }, { $set: { isRead: true, readAt: new Date() } }, { new: true }).lean<NotificationRecord>();
  const row = marked ?? (await Notification.findOne({ _id: id, userId }).lean<NotificationRecord>());
  if (!row) throw notFound();
  return mapNotification(row);
}

export async function markAllRead(userId: string): Promise<number> {
  return (await Notification.updateMany({ userId, isRead: false }, { $set: { isRead: true, readAt: new Date() } })).modifiedCount;
}

export async function removeNotification(userId: string, id: string): Promise<void> {
  if (!OBJECT_ID.test(id) || (await Notification.deleteOne({ _id: id, userId })).deletedCount === 0) throw notFound();
}

const PREFERENCE_KEYS = ['emailAll', 'emailEventReminders', 'emailClubAnnouncements', 'emailWaitlist', 'emailDigest', 'pushEnabled'] as const;

function mapPreferences(p: Partial<NotificationPreferencesDto> | null | undefined): NotificationPreferencesDto {
  // The schema supplies defaults when the user is hydrated, so every key is present here.
  const out = {} as NotificationPreferencesDto;
  for (const k of PREFERENCE_KEYS) out[k] = p?.[k] as boolean;
  return out;
}

export async function getPreferences(userId: string): Promise<NotificationPreferencesDto> {
  const user = await User.findById(userId).select('preferences');
  if (!user) throw ApiError.unauthorized('UNAUTHENTICATED');
  return mapPreferences(user.preferences);
}

export async function updatePreferences(userId: string, patch: Partial<NotificationPreferencesDto>): Promise<NotificationPreferencesDto> {
  const $set = Object.fromEntries(PREFERENCE_KEYS.filter((k) => patch[k] !== undefined).map((k) => [`preferences.${k}`, patch[k]]));
  const user = await User.findByIdAndUpdate(userId, { $set }, { new: true, runValidators: true }).select('preferences');
  if (!user) throw ApiError.unauthorized('UNAUTHENTICATED');
  return mapPreferences(user.preferences);
}

/**
 * The Settings toggles that gate a type. Types absent here (registration receipts, updates and cancellations,
 * membership decisions, announcements, system) are always delivered. `emailAll` is the master switch for the gated ones.
 */
const GATE: Partial<Record<NotificationType, keyof NotificationPreferencesDto>> = {
  event_reminder: 'emailEventReminders',
  club_announcement: 'emailClubAnnouncements',
  waitlist_promoted: 'emailWaitlist',
};

/** Writes one notification per recipient who has not opted out of this type. Duplicate ids are collapsed. */
async function deliver(userIds: Iterable<string>, n: NotificationInput): Promise<void> {
  const ids = [...new Set(userIds)];
  const gate = GATE[n.type];
  for (let i = 0; i < ids.length; i += BATCH) {
    let batch = ids.slice(i, i + BATCH);
    if (gate) {
      const users = await User.find({ _id: { $in: batch } }).select('preferences').lean<{ _id: Types.ObjectId; preferences?: Partial<NotificationPreferencesDto> }[]>();
      // A missing value counts as on: only an explicit `false` opts out.
      batch = users.filter((u) => u.preferences?.emailAll !== false && u.preferences?.[gate] !== false).map((u) => String(u._id));
    }
    if (batch.length === 0) continue;
    const rows = await Notification.insertMany(batch.map((userId) => ({ userId, ...n })), { ordered: false });
    // The rows are already persisted: a push that fails must never undo or fail the write.
    try {
      for (const row of rows) {
        const dto = mapNotification(row.toObject() as unknown as NotificationRecord);
        emitToUser(dto.userId, 'notification', dto);
      }
    } catch (err) {
      console.error('notification push failed', err);
    }
  }
}

/**
 * A fan-out runs after the domain change it reports is already committed, so a failure here is logged
 * rather than turning a successful registration, approval or edit into an error response.
 */
async function guarded(label: string, work: () => Promise<void>): Promise<void> {
  try {
    await work();
  } catch (err) {
    console.error(`${label} notification fan-out failed`, err);
  }
}

export async function notify(userIds: string[], n: NotificationInput): Promise<void> {
  await guarded(n.type, () => deliver(userIds, n));
}

/** Streams ids from a cursor into `deliver` one batch at a time. */
async function deliverStream(ids: AsyncIterable<string>, n: NotificationInput): Promise<void> {
  let batch: string[] = [];
  for await (const id of ids) {
    batch.push(id);
    if (batch.length >= BATCH) {
      await deliver(batch, n);
      batch = [];
    }
  }
  await deliver(batch, n);
}

async function* idsOf(cursor: AsyncIterable<{ [k: string]: unknown }>, key: string): AsyncGenerator<string> {
  for await (const row of cursor) yield String(row[key]);
}

export async function notifyAllUsers(n: NotificationInput): Promise<void> {
  await guarded(n.type, () => deliverStream(idsOf(User.find({}).select('_id').lean().cursor(), '_id'), n));
}

export async function notifyClubMembers(clubId: Types.ObjectId | string, n: NotificationInput): Promise<void> {
  await guarded(n.type, () => deliverStream(idsOf(Membership.find({ clubId, status: 'active' }).select('userId').lean().cursor(), 'userId'), n));
}

export async function notifyRegistrants(eventId: Types.ObjectId | string, statuses: ('confirmed' | 'waitlisted')[], n: NotificationInput): Promise<void> {
  await guarded(n.type, () => deliverStream(idsOf(Registration.find({ eventId, status: { $in: statuses } }).select('userId').lean().cursor(), 'userId'), n));
}
