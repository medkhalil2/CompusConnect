import { Types, type FilterQuery } from 'mongoose';
import type { EventDto, EventStatusLabel, PaginatedDto } from '@contract';
import { ApiError } from '../../lib/api-error';
import { getClubRoles } from '../../middleware';
import { Club, Event, Registration, User } from '../../models';
import { recordAuditAs } from '../audit/audit.service';
import { notify, notifyRegistrants } from '../notifications/notifications.service';
import type { CreateEventInput, ListEventsQuery, UpdateEventInput } from './events.schema';

export interface Viewer {
  id: string;
  role: 'student' | 'faculty' | 'admin';
}

/** The stored shape of an event as read with `.lean()`; the DTO mapper picks fields from it explicitly. */
interface EventRecord {
  _id: Types.ObjectId;
  title: string;
  description: string;
  shortDescription?: string | null;
  category: EventDto['category'];
  status: EventDto['status'];
  coverImageUrl?: string | null;
  startDate: Date;
  endDate: Date;
  location: string;
  isOnline?: boolean | null;
  meetingUrl?: string | null;
  maxCapacity?: number | null;
  currentRegistrations: number;
  waitlistCount: number;
  waitlistEnabled?: boolean | null;
  tags?: string[];
  organizerId: Types.ObjectId;
  organizerName: string;
  clubId?: Types.ObjectId | null;
  clubName?: string | null;
  host?: string | null;
  badge?: string | null;
  agenda?: { time?: string; duration?: string; title?: string; location?: string; description?: string }[];
  speakers?: { name?: string; role?: string; org?: string; avatarUrl?: string }[];
  perks?: string[];
  prerequisites?: { title?: string; desc?: string; icon?: string }[];
  createdAt: Date;
  updatedAt: Date;
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
/** At or below this fraction of capacity remaining, an event reads "Few Spots Left". */
const FEW_SPOTS_FRACTION = 0.1;

const OBJECT_ID = /^[0-9a-f]{24}$/i;
const notFound = () => ApiError.notFound('NOT_FOUND', 'Event not found');

function statusLabel(e: EventRecord): EventStatusLabel {
  if (e.maxCapacity == null) return 'Open';
  const remaining = e.maxCapacity - e.currentRegistrations;
  if (remaining <= 0) return e.waitlistEnabled ? 'Waitlist' : 'Closed';
  return remaining / e.maxCapacity <= FEW_SPOTS_FRACTION ? 'Few Spots Left' : 'Open';
}

/** Picks fields one by one: spreading a lean document would leak `_id`, `__v` and the seed-only `slug`. */
function mapEvent(e: EventRecord, ticketCode: string | undefined): EventDto {
  return {
    id: String(e._id),
    title: e.title,
    description: e.description,
    ...(e.shortDescription != null && { shortDescription: e.shortDescription }),
    category: e.category,
    status: e.status,
    ...(e.coverImageUrl != null && { coverImageUrl: e.coverImageUrl }),
    startDate: e.startDate.toISOString(),
    endDate: e.endDate.toISOString(),
    location: e.location,
    isOnline: e.isOnline ?? false,
    ...(e.meetingUrl != null && { meetingUrl: e.meetingUrl }),
    maxCapacity: e.maxCapacity ?? null,
    currentRegistrations: e.currentRegistrations,
    waitlistEnabled: e.waitlistEnabled ?? false,
    tags: e.tags ?? [],
    organizerId: String(e.organizerId),
    organizerName: e.organizerName,
    ...(e.clubId != null && { clubId: String(e.clubId) }),
    ...(e.clubName != null && { clubName: e.clubName }),
    ...(e.host != null && { host: e.host }),
    ...(e.badge != null && { badge: e.badge }),
    agenda: (e.agenda ?? []).map((a) => ({
      time: a.time ?? '',
      duration: a.duration ?? '',
      title: a.title ?? '',
      location: a.location ?? '',
      ...(a.description != null && { description: a.description }),
    })),
    speakers: (e.speakers ?? []).map((s) => ({ name: s.name ?? '', role: s.role ?? '', org: s.org ?? '', avatarUrl: s.avatarUrl ?? '' })),
    perks: e.perks ?? [],
    prerequisites: (e.prerequisites ?? []).map((p) => ({ title: p.title ?? '', desc: p.desc ?? '', icon: p.icon ?? '' })),
    statusLabel: statusLabel(e),
    waitlistCount: e.waitlistCount,
    ...(ticketCode !== undefined && { ticketCode }),
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  };
}

/** One query for the whole page: the viewer's confirmed tickets, keyed by event id. */
async function toEventDtos(events: EventRecord[], viewer: Viewer): Promise<EventDto[]> {
  if (events.length === 0) return [];
  const regs = await Registration.find({ userId: viewer.id, status: 'confirmed', eventId: { $in: events.map((e) => e._id) } })
    .select('eventId ticketCode')
    .lean();
  const tickets = new Map(regs.map((r) => [String(r.eventId), r.ticketCode]));
  return events.map((e) => mapEvent(e, tickets.get(String(e._id))));
}

export async function toEventDto(event: EventRecord, viewer: Viewer): Promise<EventDto> {
  return (await toEventDtos([event], viewer))[0]!;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);

export interface ListOptions {
  /** Restrict to events the viewer organizes, in any status (`GET /api/events/mine`). */
  mine?: boolean;
}

/**
 * Students see `published`; an organizer additionally sees their own drafts and a club president the
 * drafts of their clubs; an admin sees everything. `filters.status` narrows within that visibility.
 */
export async function listEvents(filters: ListEventsQuery, viewer: Viewer, opts: ListOptions = {}): Promise<PaginatedDto<EventDto>> {
  const and: FilterQuery<unknown>[] = [];
  if (opts.mine) {
    and.push({ organizerId: viewer.id });
  } else if (viewer.role !== 'admin') {
    const roles = await getClubRoles(viewer.id);
    const presided = Object.keys(roles).filter((id) => roles[id] === 'president');
    and.push({ $or: [{ status: 'published' }, { organizerId: viewer.id }, { clubId: { $in: presided } }] });
  }
  if (filters.status) and.push({ status: filters.status });
  if (filters.category) and.push({ category: filters.category });
  if (filters.clubId) and.push({ clubId: filters.clubId });
  if (filters.search) and.push({ $text: { $search: filters.search } });
  if (filters.dateFrom) and.push({ startDate: { $gte: filters.dateFrom } });
  if (filters.dateTo) and.push({ startDate: { $lte: filters.dateTo } });
  const query = and.length ? { $and: and } : {};

  const limit = clamp(filters.limit ?? DEFAULT_LIMIT, 1, MAX_LIMIT);
  const total = await Event.countDocuments(query);
  const totalPages = Math.ceil(total / limit);
  // The page reported is the page served, so an out-of-range request is distinguishable from "no results".
  const page = clamp(filters.page ?? 1, 1, Math.max(1, totalPages));

  const dir = filters.sortOrder === 'desc' ? -1 : 1;
  const rows = await Event.find(query)
    .sort({ [filters.sortBy ?? 'startDate']: dir, _id: dir })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean<EventRecord[]>();

  return { data: await toEventDtos(rows, viewer), total, page, limit, totalPages };
}

function parseId(id: string): string {
  if (!OBJECT_ID.test(id)) throw notFound();
  return id;
}

async function presidesClub(event: EventRecord, viewer: Viewer): Promise<boolean> {
  if (!event.clubId) return false;
  return (await getClubRoles(viewer.id))[String(event.clubId)] === 'president';
}

/** Edit and delete: the organizer, a president of the event's club, or an admin. */
export async function canManage(event: EventRecord, viewer: Viewer): Promise<boolean> {
  return viewer.role === 'admin' || String(event.organizerId) === viewer.id || (await presidesClub(event, viewer));
}

export async function loadEvent(id: string): Promise<EventRecord> {
  const event = await Event.findById(parseId(id)).lean<EventRecord>();
  if (!event) throw notFound();
  return event;
}

/** Drafts exist only for those who may manage them; everyone else gets the same 404 as for a missing id. */
async function loadVisibleEvent(id: string, viewer: Viewer): Promise<{ event: EventRecord; manage: boolean }> {
  const event = await loadEvent(id);
  const manage = await canManage(event, viewer);
  if (event.status === 'draft' && !manage) throw notFound();
  return { event, manage };
}

export async function getEvent(id: string, viewer: Viewer): Promise<EventDto> {
  return toEventDto((await loadVisibleEvent(id, viewer)).event, viewer);
}

export async function listClubEvents(clubId: string, filters: ListEventsQuery, viewer: Viewer): Promise<PaginatedDto<EventDto>> {
  if (!OBJECT_ID.test(clubId) || !(await Club.exists({ _id: clubId }))) throw ApiError.notFound('NOT_FOUND', 'Club not found');
  return listEvents({ ...filters, clubId }, viewer);
}

function assertInvariants(e: { startDate: Date; endDate: Date; isOnline?: boolean | null; meetingUrl?: string | null }): void {
  if (e.endDate.getTime() <= e.startDate.getTime()) {
    throw ApiError.badRequest('INVALID_DATE_RANGE', 'endDate must be after startDate');
  }
  if (e.isOnline && !e.meetingUrl) {
    throw ApiError.badRequest('MEETING_URL_REQUIRED', 'meetingUrl is required for an online event');
  }
}

export async function createEvent(input: CreateEventInput, viewer: Viewer): Promise<EventDto> {
  const { clubId, ...fields } = input;
  assertInvariants(fields);

  let clubName: string | undefined;
  if (clubId) {
    const club = await Club.findById(clubId).select('name').lean();
    if (!club) throw ApiError.notFound('NOT_FOUND', 'Club not found');
    const role = (await getClubRoles(viewer.id))[clubId];
    if (viewer.role !== 'admin' && role !== 'officer' && role !== 'president') throw ApiError.forbidden('FORBIDDEN');
    clubName = club.name;
  } else if (viewer.role === 'student') {
    // A club officer creates events for their club, which must be named; a bare student may not.
    throw ApiError.forbidden('FORBIDDEN');
  }

  const organizer = await User.findById(viewer.id).select('firstName lastName').lean();
  if (!organizer) throw ApiError.unauthorized('UNAUTHENTICATED');

  const doc = await Event.create({
    ...fields,
    organizerId: viewer.id,
    organizerName: `${organizer.firstName} ${organizer.lastName}`,
    ...(clubId && { clubId, clubName }),
  });
  return toEventDto(doc.toObject() as EventRecord, viewer);
}

export async function updateEvent(id: string, input: UpdateEventInput, viewer: Viewer): Promise<EventDto> {
  const { event } = await loadVisibleEvent(id, viewer);
  if (!(await canManage(event, viewer))) throw ApiError.forbidden('FORBIDDEN');

  assertInvariants({
    startDate: input.startDate ?? event.startDate,
    endDate: input.endDate ?? event.endDate,
    isOnline: input.isOnline ?? event.isOnline,
    meetingUrl: input.meetingUrl ?? event.meetingUrl,
  });

  // Lowering capacity is conditional on the live counter, so a registration landing between the read
  // above and this write cannot leave the event over-subscribed.
  const filter: FilterQuery<unknown> = { _id: event._id };
  if (input.maxCapacity != null) filter['currentRegistrations'] = { $lte: input.maxCapacity };
  const updated = await Event.findOneAndUpdate(filter, { $set: input }, { new: true, runValidators: true }).lean<EventRecord>();
  if (!updated) {
    if (!(await Event.exists({ _id: event._id }))) throw notFound();
    throw ApiError.conflict('CAPACITY_BELOW_REGISTERED', 'maxCapacity cannot be lower than current registrations');
  }

  await notifyEventChange(event, updated);

  if (input.maxCapacity !== undefined && updated.waitlistCount > 0) {
    const seats = updated.maxCapacity == null ? updated.waitlistCount : updated.maxCapacity - updated.currentRegistrations;
    await promoteWaitlisted(updated, Math.min(seats, updated.waitlistCount));
    return toEventDto((await loadEvent(id)), viewer);
  }
  return toEventDto(updated, viewer);
}

/** The single call site for waitlist-promotion notifications; `notify` never throws, so a lost one cannot fail the committed promotion. */
async function notifyWaitlistPromoted(userId: Types.ObjectId, event: Pick<EventRecord, '_id' | 'title'>): Promise<void> {
  await notify([String(userId)], {
    type: 'waitlist_promoted',
    title: 'You are in!',
    message: `A spot opened up and you are now confirmed for "${event.title}".`,
    data: { eventId: String(event._id) },
  });
}

/**
 * Tells confirmed and waitlisted registrants when an event is cancelled, or when its date, time or location
 * changes. Any other edit (description, capacity, tags...) tells nobody. A cancellation wins over a reschedule.
 */
async function notifyEventChange(before: EventRecord, after: EventRecord): Promise<void> {
  const data = { eventId: String(after._id) };
  const registrants: ('confirmed' | 'waitlisted')[] = ['confirmed', 'waitlisted'];
  if (after.status === 'cancelled' && before.status !== 'cancelled') {
    await notifyRegistrants(after._id, registrants, {
      type: 'event_cancelled',
      title: 'Event cancelled',
      message: `"${after.title}" has been cancelled.`,
      data,
    });
    return;
  }
  const rescheduled =
    before.startDate.getTime() !== after.startDate.getTime() ||
    before.endDate.getTime() !== after.endDate.getTime() ||
    before.location !== after.location;
  if (rescheduled) {
    await notifyRegistrants(after._id, registrants, {
      type: 'event_updated',
      title: 'Event updated',
      message: `The date, time or location of "${after.title}" has changed.`,
      data,
    });
  }
}

/**
 * Promotes up to `count` waitlisters in ascending `waitlistPosition`. Each pop is a single conditional
 * `findOneAndUpdate`, so concurrent callers cannot promote the same registration twice. Returns the
 * ids of the registrations promoted, in order. Shared with the registrations module.
 */
export async function promoteWaitlisted(event: Pick<EventRecord, '_id' | 'title'>, count: number): Promise<Types.ObjectId[]> {
  const promoted: Types.ObjectId[] = [];
  for (let i = 0; i < count; i++) {
    // Claim-first, as `register` does: the seat is taken before any row says 'confirmed', so a row can never
    // read confirmed without a seat behind it (a cancel in that window would release a seat never claimed).
    const claimed = await Event.findOneAndUpdate(
      { _id: event._id, $or: [{ maxCapacity: null }, { $expr: { $lt: ['$currentRegistrations', '$maxCapacity'] } }] },
      { $inc: { currentRegistrations: 1 } },
    );
    if (!claimed) return promoted;
    const reg = await Registration.findOneAndUpdate(
      { eventId: event._id, status: 'waitlisted' },
      { $set: { status: 'confirmed' }, $unset: { waitlistPosition: 1 } },
      { sort: { waitlistPosition: 1 }, new: false },
    );
    if (!reg) {
      // Nobody left to promote: hand the seat back. At worst capacity is briefly under-reported.
      await Event.updateOne({ _id: event._id, currentRegistrations: { $gt: 0 } }, { $inc: { currentRegistrations: -1 } });
      return promoted;
    }
    await Event.updateOne({ _id: event._id, waitlistCount: { $gt: 0 } }, { $inc: { waitlistCount: -1 } });
    promoted.push(reg._id);
    await notifyWaitlistPromoted(reg.userId, event);
  }
  return promoted;
}

export async function deleteEvent(id: string, viewer: Viewer): Promise<void> {
  const { event } = await loadVisibleEvent(id, viewer);
  if (!(await canManage(event, viewer))) throw ApiError.forbidden('FORBIDDEN');
  const removed = await Event.deleteOne({ _id: event._id });
  await Registration.deleteMany({ eventId: event._id });
  // An admin's deletion is a governance action; of two concurrent deletes, only the one that removed the row records it.
  if (viewer.role === 'admin' && removed.deletedCount === 1) {
    await recordAuditAs(viewer.id, 'event.delete', { type: 'event', id: String(event._id) }, `Deleted event "${event.title}"`, 'governance');
  }
}
