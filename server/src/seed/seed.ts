import bcrypt from 'bcryptjs';
import mongoose, { type Model, type Types } from 'mongoose';
import type { UserRole } from '@contract';
import { env } from '../config/env';
import { connectDb } from '../db/connect';
import { BCRYPT_COST } from '../lib/password';
import {
  User, Event, Registration, Club, Membership, Announcement, Notification, RefreshToken, AuditLog,
} from '../models';
import {
  USERS, EVENTS, CLUBS, PENDING_CLUBS, MEMBERSHIPS, REGISTRATIONS, ANNOUNCEMENTS, NOTIFICATIONS, AUDIT_LOGS,
} from './fixtures';

export const DEMO_ACCOUNTS: { email: string; role: UserRole }[] = USERS.map((u) => ({ email: u.email, role: u.role }));

type Doc = Record<string, unknown>;

/**
 * Upsert on a natural key. `set` is rewritten on every run; `onInsert` (creation timestamps) only the first time.
 * Mongoose's own timestamps are off so fixture dates are kept verbatim.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function upsert(model: Model<any>, filter: Doc, set: Doc, onInsert: Doc = {}): Promise<void> {
  const clean: Doc = {};
  const unset: Doc = {};
  for (const [k, v] of Object.entries(set)) (v === undefined ? unset : clean)[k] = v;
  await model.updateOne(
    filter,
    { $set: clean, $setOnInsert: onInsert, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
    { upsert: true, timestamps: false },
  );
}

function need<T>(map: Map<string, T>, key: string, what: string): T {
  const v = map.get(key);
  if (v === undefined) throw new Error(`Seed fixture references unknown ${what} "${key}"`);
  return v;
}

export async function seed(opts: { reset: boolean; force?: boolean }): Promise<void> {
  if (env.NODE_ENV === 'production' && !opts.force) {
    throw new Error('Refusing to seed in production without an explicit force flag (--force)');
  }
  if (opts.reset) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const all: Model<any>[] = [User, Event, Registration, Club, Membership, Announcement, Notification, RefreshToken, AuditLog];
    await Promise.all(all.map((m) => m.deleteMany({})));
  }

  // Users
  const passwordHash = await bcrypt.hash(env.SEED_DEMO_PASSWORD, BCRYPT_COST);
  for (const u of USERS) {
    await upsert(
      User,
      { email: u.email },
      { firstName: u.firstName, lastName: u.lastName, role: u.role, avatarUrl: u.avatarUrl, passwordHash, updatedAt: u.updatedAt },
      { createdAt: u.createdAt },
    );
  }
  const users = await User.find({ email: { $in: USERS.map((u) => u.email) } });
  const userByKey = new Map<string, { id: Types.ObjectId; name: string }>();
  for (const fx of USERS) {
    const doc = users.find((d) => d.email === fx.email)!;
    userByKey.set(fx.key, { id: doc._id, name: `${doc.firstName} ${doc.lastName}` });
  }

  // Clubs
  for (const c of [...CLUBS, ...PENDING_CLUBS]) {
    const president = need(userByKey, c.presidentId, 'user');
    const { slug, presidentId, createdBy, createdAt, updatedAt, ...rest } = c;
    void presidentId;
    await upsert(
      Club,
      { slug },
      {
        ...rest,
        presidentId: president.id,
        presidentName: president.name,
        createdBy: need(userByKey, createdBy, 'user').id,
        updatedAt,
      },
      { createdAt },
    );
  }
  const clubs = await Club.find({ slug: { $in: [...CLUBS, ...PENDING_CLUBS].map((c) => c.slug) } });
  const clubBySlug = new Map(clubs.map((c) => [c.slug as string, c]));

  // Memberships: explicit fixtures first, then the president of every approved club.
  for (const m of MEMBERSHIPS) {
    const clubId = need(clubBySlug, m.clubId, 'club')._id;
    const userId = need(userByKey, m.userId, 'user').id;
    await upsert(Membership, { clubId, userId }, { role: m.role, status: m.status }, { joinedAt: m.joinedAt });
  }
  for (const c of CLUBS) {
    const club = need(clubBySlug, c.slug, 'club');
    await upsert(
      Membership,
      { clubId: club._id, userId: club.presidentId },
      {},
      { role: 'president', status: 'active', joinedAt: c.createdAt },
    );
  }

  // Events
  for (const e of EVENTS) {
    const { slug, organizerId, clubId, createdAt, updatedAt, ...rest } = e;
    await upsert(
      Event,
      { slug },
      {
        ...rest,
        organizerId: need(userByKey, organizerId, 'user').id,
        clubId: clubId ? need(clubBySlug, clubId, 'club')._id : undefined,
        updatedAt,
      },
      { createdAt },
    );
  }
  const events = await Event.find({ slug: { $in: EVENTS.map((e) => e.slug) } });
  const eventBySlug = new Map(events.map((e) => [e.slug as string, e]));

  // Registrations
  for (const r of REGISTRATIONS) {
    const eventId = need(eventBySlug, r.eventId, 'event')._id;
    const userId = need(userByKey, r.userId, 'user').id;
    await upsert(
      Registration,
      { eventId, userId },
      { status: r.status, waitlistPosition: r.waitlistPosition, ticketCode: r.ticketCode },
      { registeredAt: r.registeredAt },
    );
  }

  // Announcements
  for (const a of ANNOUNCEMENTS) {
    const { authorId, createdAt, updatedAt, ...rest } = a;
    await upsert(
      Announcement,
      { title: a.title },
      { ...rest, authorId: need(userByKey, authorId, 'user').id, updatedAt },
      { createdAt },
    );
  }
  const announcements = await Announcement.find();
  const announcementByTitle = new Map(announcements.map((a) => [a.title, a]));

  // Notifications: fixture slugs in `data` become real ids so deep links resolve.
  for (const n of NOTIFICATIONS) {
    const { userId, data, createdAt, ...rest } = n;
    const resolved: Doc = { action: data.action };
    if (data.eventId) resolved['eventId'] = String(need(eventBySlug, data.eventId, 'event')._id);
    if (data.clubId) resolved['clubId'] = String(need(clubBySlug, data.clubId, 'club')._id);
    const uid = need(userByKey, userId, 'user').id;
    await upsert(Notification, { userId: uid, title: n.title }, { ...rest, data: resolved }, { createdAt });
  }

  // Audit logs
  for (const l of AUDIT_LOGS) {
    const { actorId, target, createdAt, ...rest } = l;
    const targetId = target.startsWith('ann:')
      ? String(need(announcementByTitle, target.slice(4), 'announcement')._id)
      : String((userByKey.get(target)?.id ?? clubBySlug.get(target)?._id) ?? need(userByKey, target, 'target'));
    await upsert(
      AuditLog,
      { action: l.action, summary: l.summary },
      { ...rest, actorId: need(userByKey, actorId, 'user').id, targetId },
      { createdAt },
    );
  }

  // Counters are derived from the rows actually written, never from fixture literals.
  for (const e of await Event.find()) {
    const [confirmed, waitlisted] = await Promise.all([
      Registration.countDocuments({ eventId: e._id, status: 'confirmed' }),
      Registration.countDocuments({ eventId: e._id, status: 'waitlisted' }),
    ]);
    await Event.updateOne({ _id: e._id }, { $set: { currentRegistrations: confirmed, waitlistCount: waitlisted } }, { timestamps: false });
  }
  for (const c of await Club.find()) {
    const active = await Membership.countDocuments({ clubId: c._id, status: 'active' });
    await Club.updateOne({ _id: c._id }, { $set: { memberCount: active } }, { timestamps: false });
  }
}

async function main(): Promise<void> {
  await connectDb(env.MONGODB_URI, env.MONGODB_DB);
  await seed({ reset: process.argv.includes('--reset'), force: process.argv.includes('--force') });
  const models = { User, Event, Registration, Club, Membership, Announcement, Notification, AuditLog };
  for (const [name, model] of Object.entries(models)) {
    console.log(`${name.padEnd(14)} ${await model.countDocuments()}`);
  }
  await mongoose.disconnect();
}

if (require.main === module) {
  main().catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });
}
