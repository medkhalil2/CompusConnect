import type { FilterQuery, Types } from 'mongoose';
import type { AnnouncementDto, PaginatedDto } from '@contract';
import { ApiError } from '../../lib/api-error';
import { getClubRoles } from '../../middleware';
import { Announcement, Club, Event, User } from '../../models';
import { notifyAllUsers, notifyClubMembers, type NotificationInput } from '../notifications/notifications.service';
import type { CreateAnnouncementInput, ListAnnouncementsQuery, UpdateAnnouncementInput } from './announcements.schema';

export interface Viewer {
  id: string;
  role: 'student' | 'faculty' | 'admin';
}

/** The stored shape of an announcement as read with `.lean()`; the DTO mapper picks fields from it explicitly. */
export interface AnnouncementRecord {
  _id: Types.ObjectId;
  title: string;
  content: string;
  type: AnnouncementDto['type'];
  priority: AnnouncementDto['priority'];
  authorId: Types.ObjectId;
  authorName: string;
  authorRole: AnnouncementDto['authorRole'];
  clubId?: Types.ObjectId | null;
  clubName?: string | null;
  eventId?: Types.ObjectId | null;
  isPinned?: boolean | null;
  publishAt: Date;
  expireAt?: Date | null;
  notifyPending?: boolean | null;
  attachments?: { _id: Types.ObjectId; name: string; url: string; type: string; size: number }[];
  createdAt: Date;
  updatedAt: Date;
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const OBJECT_ID = /^[0-9a-f]{24}$/i;
const notFound = () => ApiError.notFound('NOT_FOUND', 'Announcement not found');
const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);

/** Picks fields one by one: spreading a lean document would leak `_id` and `__v`. */
function mapAnnouncement(a: AnnouncementRecord): AnnouncementDto {
  return {
    id: String(a._id),
    title: a.title,
    content: a.content,
    type: a.type,
    priority: a.priority,
    authorId: String(a.authorId),
    authorName: a.authorName,
    authorRole: a.authorRole,
    ...(a.clubId != null && { clubId: String(a.clubId) }),
    ...(a.clubName != null && { clubName: a.clubName }),
    ...(a.eventId != null && { eventId: String(a.eventId) }),
    isPinned: a.isPinned ?? false,
    publishAt: a.publishAt.toISOString(),
    ...(a.expireAt != null && { expireAt: a.expireAt.toISOString() }),
    attachments: (a.attachments ?? []).map((x) => ({ id: String(x._id), name: x.name, url: x.url, type: x.type, size: x.size })),
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
}

/**
 * Expired rows are hidden from every list; a future `publishAt` is hidden from everyone but its author
 * and admins. `filters` narrow within that visibility.
 */
export async function listAnnouncements(filters: ListAnnouncementsQuery, viewer: Viewer): Promise<PaginatedDto<AnnouncementDto>> {
  const now = new Date();
  const and: FilterQuery<unknown>[] = [{ $or: [{ expireAt: null }, { expireAt: { $gt: now } }] }];
  if (viewer.role !== 'admin') and.push({ $or: [{ publishAt: { $lte: now } }, { authorId: viewer.id }] });
  if (filters.type) and.push({ type: filters.type });
  if (filters.clubId) and.push({ clubId: filters.clubId });
  if (filters.isPinned !== undefined) and.push({ isPinned: filters.isPinned });
  const query = { $and: and };

  const limit = clamp(filters.limit ?? DEFAULT_LIMIT, 1, MAX_LIMIT);
  const total = await Announcement.countDocuments(query);
  const totalPages = Math.ceil(total / limit);
  // The page reported is the page served, so an out-of-range request is distinguishable from "no results".
  const page = clamp(filters.page ?? 1, 1, Math.max(1, totalPages));

  const rows = await Announcement.find(query)
    .sort({ isPinned: -1, publishAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean<AnnouncementRecord[]>();
  return { data: rows.map(mapAnnouncement), total, page, limit, totalPages };
}

export async function listClubAnnouncements(clubId: string, filters: ListAnnouncementsQuery, viewer: Viewer): Promise<PaginatedDto<AnnouncementDto>> {
  if (!OBJECT_ID.test(clubId) || !(await Club.exists({ _id: clubId }))) throw ApiError.notFound('NOT_FOUND', 'Club not found');
  return listAnnouncements({ ...filters, clubId }, viewer);
}

async function loadAnnouncement(id: string): Promise<AnnouncementRecord> {
  if (!OBJECT_ID.test(id)) throw notFound();
  const a = await Announcement.findById(id).lean<AnnouncementRecord>();
  if (!a) throw notFound();
  return a;
}

const isManager = (a: AnnouncementRecord, viewer: Viewer) => viewer.role === 'admin' || String(a.authorId) === viewer.id;

export async function getAnnouncement(id: string, viewer: Viewer): Promise<AnnouncementDto> {
  const a = await loadAnnouncement(id);
  // Not yet published: the same 404 as a missing id for everyone but the author and admins.
  if (a.publishAt.getTime() > Date.now() && !isManager(a, viewer)) throw notFound();
  return mapAnnouncement(a);
}

const PREVIEW_LENGTH = 140;

/** Club announcements notify the club's active members; global/academic/emergency notify everyone; event posts notify no one. */
export async function fanOutAnnouncement(a: AnnouncementRecord): Promise<void> {
  if (a.type === 'event') return;
  const content = a.content.length > PREVIEW_LENGTH ? `${a.content.slice(0, PREVIEW_LENGTH)}…` : a.content;
  const base: Pick<NotificationInput, 'title' | 'message'> = { title: a.title, message: content };
  const data = { announcementId: String(a._id), ...(a.clubId != null && { clubId: String(a.clubId) }) };
  if (a.type === 'club') {
    if (a.clubId) await notifyClubMembers(a.clubId, { ...base, type: 'club_announcement', data });
    return;
  }
  await notifyAllUsers({ ...base, type: 'announcement_published', data });
}

/**
 * The single call site for fan-out on publish, called once after the row is stored. A post scheduled for the
 * future is not readable yet, so it does not notify now: it was stored with `notifyPending`, and the scheduler
 * (`publishDueAnnouncements`) fans it out when `publishAt` arrives.
 */
async function onAnnouncementPublished(announcement: AnnouncementRecord): Promise<void> {
  if (announcement.notifyPending) return;
  await fanOutAnnouncement(announcement);
}

/**
 * The authorization matrix, by type. Returns the club name for a club announcement.
 *  - club: an officer/president of THAT club, or an admin
 *  - global/academic/emergency: faculty or an admin
 *  - event: the event's organizer, or an admin
 */
async function authorizeCreate(input: CreateAnnouncementInput, viewer: Viewer): Promise<{ clubName?: string }> {
  const isAdmin = viewer.role === 'admin';
  switch (input.type) {
    case 'club': {
      const role = (await getClubRoles(viewer.id))[input.clubId!];
      if (!isAdmin && role !== 'officer' && role !== 'president') throw ApiError.forbidden('FORBIDDEN');
      const club = await Club.findById(input.clubId).select('name').lean();
      if (!club) throw ApiError.notFound('NOT_FOUND', 'Club not found');
      return { clubName: club.name };
    }
    case 'event': {
      const event = await Event.findById(input.eventId).select('organizerId').lean();
      if (!event) throw ApiError.notFound('NOT_FOUND', 'Event not found');
      if (!isAdmin && String(event.organizerId) !== viewer.id) throw ApiError.forbidden('FORBIDDEN');
      return {};
    }
    default:
      if (viewer.role !== 'faculty' && !isAdmin) throw ApiError.forbidden('FORBIDDEN');
      return {};
  }
}

export async function createAnnouncement(input: CreateAnnouncementInput, viewer: Viewer): Promise<AnnouncementDto> {
  const { clubName } = await authorizeCreate(input, viewer);
  const author = await User.findById(viewer.id).select('firstName lastName').lean();
  if (!author) throw ApiError.unauthorized('UNAUTHENTICATED');

  const { clubId, eventId, ...fields } = input;
  const doc = await Announcement.create({
    ...fields,
    ...(fields.publishAt && fields.publishAt.getTime() > Date.now() && { notifyPending: true }),
    // Only the reference that belongs to the type is stored.
    ...(input.type === 'club' && { clubId, clubName }),
    ...(input.type === 'event' && { eventId }),
    authorId: viewer.id,
    authorName: `${author.firstName} ${author.lastName}`,
    authorRole: viewer.role,
  });
  const record = doc.toObject() as AnnouncementRecord;
  await onAnnouncementPublished(record);
  return mapAnnouncement(record);
}

export async function updateAnnouncement(id: string, input: UpdateAnnouncementInput, viewer: Viewer): Promise<AnnouncementDto> {
  const a = await loadAnnouncement(id);
  if (!isManager(a, viewer)) throw ApiError.forbidden('FORBIDDEN');
  const { expireAt, ...rest } = input;
  const $set: Record<string, unknown> = { ...rest, ...(expireAt && { expireAt }) };
  const update = { $set, ...(expireAt === null && { $unset: { expireAt: 1 } }) };
  const updated = await Announcement.findOneAndUpdate({ _id: a._id }, update, { new: true, runValidators: true }).lean<AnnouncementRecord>();
  if (!updated) throw notFound();
  return mapAnnouncement(updated);
}

export async function deleteAnnouncement(id: string, viewer: Viewer): Promise<void> {
  const a = await loadAnnouncement(id);
  if (!isManager(a, viewer)) throw ApiError.forbidden('FORBIDDEN');
  await Announcement.deleteOne({ _id: a._id });
}
