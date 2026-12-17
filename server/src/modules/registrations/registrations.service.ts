import { randomBytes } from 'node:crypto';
import type { HydratedDocument, Types } from 'mongoose';
import type { RegistrationDto } from '@contract';
import { ApiError } from '../../lib/api-error';
import { Event, Registration } from '../../models';
import type { RegistrationAttrs } from '../../models/registration.model';
import { canManage, loadEvent, promoteWaitlisted, type Viewer } from '../events/events.service';
import { notify } from '../notifications/notifications.service';

/*
 * No transactions: the invariant "confirmed registrations never exceed capacity" rests on three rules.
 *   1. The seat is claimed FIRST, by one conditional atomic update on the event document.
 *   2. The registration row is written SECOND. If that fails, the seat is released by a compensating
 *      `$inc: -1`, so a crash or error can leave capacity under-reported, never over-subscribed.
 *   3. The unique `{eventId, userId}` index makes at-most-once registration a database guarantee.
 *
 * Waitlist positions are SPARSE on disk (taken from the monotonic `Event.waitlistSeq`, never reused or
 * renumbered, so no write ever has to touch other people's rows) and DENSE on the wire (`toDto` reports
 * the rank among those still waiting).
 */

type RegistrationDoc = HydratedDocument<RegistrationAttrs>;
type Counter = 'currentRegistrations' | 'waitlistCount';

const alreadyRegistered = () => ApiError.conflict('ALREADY_REGISTERED', 'You are already registered for this event');
const notRegistered = () => ApiError.notFound('NOT_REGISTERED', 'You are not registered for this event');
const newTicketCode = () => `REG-${randomBytes(4).toString('hex').toUpperCase()}`;

/** One query for every waiting row's rank, however many rows are being mapped. */
async function toDtos(regs: RegistrationDoc[]): Promise<RegistrationDto[]> {
  const eventIds = [...new Set(regs.filter((r) => r.status === 'waitlisted').map((r) => String(r.eventId)))];
  const rank = new Map<string, number>();
  if (eventIds.length > 0) {
    const waiting = await Registration.find({ eventId: { $in: eventIds }, status: 'waitlisted' })
      .select('waitlistPosition')
      .sort({ eventId: 1, waitlistPosition: 1 })
      .lean();
    const seen = new Map<string, number>();
    for (const w of waiting) {
      const k = String(w.eventId);
      const r = (seen.get(k) ?? 0) + 1;
      seen.set(k, r);
      rank.set(String(w._id), r);
    }
  }
  return regs.map((reg) => ({
    id: reg.id,
    eventId: String(reg.eventId),
    userId: String(reg.userId),
    status: reg.status,
    ...(rank.has(reg.id) && { waitlistPosition: rank.get(reg.id)! }),
    ...(reg.status === 'confirmed' && { ticketCode: reg.ticketCode }),
    registeredAt: reg.registeredAt.toISOString(),
    ...(reg.checkedInAt && { checkedInAt: reg.checkedInAt.toISOString() }),
  }));
}

export async function toDto(reg: RegistrationDoc): Promise<RegistrationDto> {
  return (await toDtos([reg]))[0]!;
}

/** Releases a claimed seat or waitlist slot. The `$gt: 0` guard keeps a double release from going negative. */
async function release(eventId: Types.ObjectId | string, counter: Counter): Promise<void> {
  await Event.updateOne({ _id: eventId, [counter]: { $gt: 0 } }, { $inc: { [counter]: -1 } });
}

type Claim = { status: 'confirmed' } | { status: 'waitlisted'; position: number };

/** Step 1. `maxCapacity: null` is unlimited; `0` (or anything the counter has reached) is full. */
async function claim(eventId: Types.ObjectId, waitlistEnabled: boolean): Promise<Claim> {
  const seat = await Event.findOneAndUpdate(
    { _id: eventId, $or: [{ maxCapacity: null }, { $expr: { $lt: ['$currentRegistrations', '$maxCapacity'] } }] },
    { $inc: { currentRegistrations: 1 } },
    { new: true },
  ).lean();
  if (seat) return { status: 'confirmed' };
  if (!waitlistEnabled) throw ApiError.conflict('EVENT_FULL', 'This event is full');

  // One pipeline update bumps the counter and mints the position, so concurrent waitlisters get distinct
  // positions. `max(seq, count)` also covers events whose rows predate `waitlistSeq`.
  const slot = await Event.findOneAndUpdate(
    { _id: eventId, waitlistEnabled: true },
    [
      {
        $set: {
          waitlistCount: { $add: [{ $ifNull: ['$waitlistCount', 0] }, 1] },
          waitlistSeq: { $add: [{ $max: [{ $ifNull: ['$waitlistSeq', 0] }, { $ifNull: ['$waitlistCount', 0] }] }, 1] },
        },
      },
    ],
    { new: true, updatePipeline: true },
  ).lean<{ waitlistSeq: number }>();
  if (!slot) throw ApiError.conflict('EVENT_FULL', 'This event is full');
  return { status: 'waitlisted', position: slot.waitlistSeq };
}

/** Step 2. A cancelled row is re-activated in place; otherwise insert, and let the unique index arbitrate. */
async function writeRow(eventId: Types.ObjectId, userId: string, c: Claim): Promise<RegistrationDoc> {
  const fields = {
    status: c.status,
    ticketCode: newTicketCode(),
    registeredAt: new Date(),
    ...(c.status === 'waitlisted' && { waitlistPosition: c.position }),
  };
  const revived = await Registration.findOneAndUpdate(
    { eventId, userId, status: 'cancelled' },
    { $set: fields, $unset: { checkedInAt: 1, ...(c.status === 'confirmed' && { waitlistPosition: 1 }) } },
    { new: true },
  );
  if (revived) return revived;
  try {
    return await Registration.create({ eventId, userId, ...fields });
  } catch (err) {
    if ((err as { code?: unknown }).code === 11000) throw alreadyRegistered();
    throw err;
  }
}

/** `promoted` is true when a seat was found free right after queueing and the registrant was confirmed at once. */
export async function register(eventId: string, userId: string): Promise<{ registration: RegistrationDoc; promoted: boolean }> {
  const event = await loadEvent(eventId);
  if (event.status === 'draft') throw ApiError.notFound('NOT_FOUND', 'Event not found');
  if (event.status !== 'published') throw ApiError.conflict('EVENT_NOT_OPEN', 'This event is not open for registration');
  // Cheap early exit that spares the counters a claim-and-release; the unique index remains the real guard.
  if (await Registration.exists({ eventId: event._id, userId, status: { $ne: 'cancelled' } })) throw alreadyRegistered();

  const c = await claim(event._id, event.waitlistEnabled ?? false);
  const counter: Counter = c.status === 'confirmed' ? 'currentRegistrations' : 'waitlistCount';
  let registration: RegistrationDoc;
  try {
    registration = await writeRow(event._id, userId, c);
  } catch (err) {
    await release(event._id, counter).catch((e) => console.error('compensating release failed', { eventId, counter, e }));
    throw err;
  }

  let promoted = false;
  if (c.status === 'waitlisted') {
    // A seat may have freed between the failed claim and the row landing; nobody else would then promote us.
    const fresh = await Event.findById(event._id).select('maxCapacity currentRegistrations').lean();
    if (fresh && (fresh.maxCapacity == null || fresh.currentRegistrations < fresh.maxCapacity)) {
      await promoteWaitlisted(event, 1);
      registration = (await Registration.findById(registration._id)) ?? registration;
      promoted = registration.status === 'confirmed';
    }
  }
  // Promoted at once: `promoteWaitlisted` already sent the `waitlist_promoted` notification, so a receipt would repeat it.
  if (!promoted) {
    const waitlisted = registration.status === 'waitlisted';
    await notify([userId], {
      type: 'event_registration',
      title: waitlisted ? 'Added to the waitlist' : 'Registration confirmed',
      message: waitlisted ? `You are on the waitlist for "${event.title}".` : `You are registered for "${event.title}".`,
      data: { eventId: String(event._id) },
    });
  }
  return { registration, promoted };
}

/**
 * Cancels an active registration; `undefined` when the user holds none. A confirmed seat is released
 * and handed to the lowest-position waitlister; the single conditional pop in `promoteWaitlisted`
 * is what stops two concurrent cancellations from promoting the same person.
 */
export async function cancelActive(eventId: Types.ObjectId | string, userId: Types.ObjectId | string): Promise<{ promoted: RegistrationDoc | null } | undefined> {
  const before = await Registration.findOneAndUpdate(
    { eventId, userId, status: { $in: ['confirmed', 'waitlisted'] } },
    { $set: { status: 'cancelled' }, $unset: { waitlistPosition: 1 } },
    { new: false },
  ).lean();
  if (!before) return undefined;

  if (before.status === 'waitlisted') {
    await release(eventId, 'waitlistCount');
    return { promoted: null };
  }
  await release(eventId, 'currentRegistrations');
  const event = await Event.findById(eventId).select('title').lean();
  if (!event) return { promoted: null };
  const [id] = await promoteWaitlisted(event, 1);
  return { promoted: id ? await Registration.findById(id) : null };
}

export async function cancel(eventId: string, userId: string): Promise<RegistrationDoc | null> {
  const event = await loadEvent(eventId);
  const result = await cancelActive(event._id, userId);
  if (!result) throw notRegistered();
  return result.promoted;
}

export async function listMine(userId: string): Promise<RegistrationDto[]> {
  const rows = await Registration.find({ userId, status: { $ne: 'cancelled' } }).sort({ registeredAt: -1, _id: -1 });
  return toDtos(rows);
}

async function loadManaged(eventId: string, viewer: Viewer) {
  const event = await loadEvent(eventId);
  if (!(await canManage(event, viewer))) throw ApiError.forbidden('FORBIDDEN');
  return event;
}

export async function listForEvent(eventId: string, viewer: Viewer): Promise<RegistrationDto[]> {
  const event = await loadManaged(eventId, viewer);
  const rows = await Registration.find({ eventId: event._id, status: { $ne: 'cancelled' } }).sort({ registeredAt: 1, _id: 1 });
  return toDtos(rows);
}

export async function checkIn(eventId: string, attendeeId: string, viewer: Viewer): Promise<RegistrationDto> {
  const event = await loadManaged(eventId, viewer);
  const reg = await Registration.findOneAndUpdate(
    { eventId: event._id, userId: attendeeId, status: 'confirmed' },
    { $set: { checkedInAt: new Date() } },
    { new: true },
  );
  if (!reg) throw ApiError.notFound('NOT_REGISTERED', 'That user has no confirmed registration for this event');
  return toDto(reg);
}
