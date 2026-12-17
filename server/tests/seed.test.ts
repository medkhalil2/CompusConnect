import bcrypt from 'bcryptjs';
import { withDb } from './helpers/db';
import { env } from '../src/config/env';
import { BCRYPT_COST } from '../src/lib/password';
import { seed, DEMO_ACCOUNTS } from '../src/seed/seed';
import { User, Event, Registration, Club, Membership, Announcement, Notification, AuditLog } from '../src/models';

withDb();

async function counts() {
  return [
    await User.countDocuments(), await Event.countDocuments(), await Registration.countDocuments(),
    await Club.countDocuments(), await Membership.countDocuments(), await Announcement.countDocuments(),
    await Notification.countDocuments(), await AuditLog.countDocuments(),
  ];
}

describe('seed', () => {
  it('creates the four demo accounts with hashed, verifiable passwords', async () => {
    await seed({ reset: true });
    expect(DEMO_ACCOUNTS).toHaveLength(4);
    for (const acct of DEMO_ACCOUNTS) {
      const u = await User.findOne({ email: acct.email }).select('+passwordHash');
      expect(u).not.toBeNull();
      expect(u!.role).toBe(acct.role);
      expect(u!.passwordHash).not.toBe(env.SEED_DEMO_PASSWORD);
      expect(await bcrypt.compare(env.SEED_DEMO_PASSWORD, u!.passwordHash)).toBe(true);
    }
    expect(await User.countDocuments({ role: 'club_admin' as never })).toBe(0);
  });

  it('creates every seeded registration against an event that exists', async () => {
    await seed({ reset: true });
    const regs = await Registration.find();
    expect(regs.length).toBeGreaterThan(0);
    const eventIds = new Set((await Event.find()).map((e) => String(e._id)));
    const userIds = new Set((await User.find()).map((u) => String(u._id)));
    for (const r of regs) {
      expect(eventIds.has(String(r.eventId))).toBe(true);
      expect(userIds.has(String(r.userId))).toBe(true);
    }
    for (const n of await Notification.find()) {
      const eid = (n.data as { eventId?: string } | undefined)?.eventId;
      if (eid) expect(eventIds.has(eid)).toBe(true);
    }
  });

  it('is idempotent: running it twice leaves the same document counts', async () => {
    await seed({ reset: true });
    const first = await counts();
    await seed({ reset: false });
    expect(await counts()).toEqual(first);
    expect(first.every((n) => n > 0)).toBe(true);
  });

  it('seeds a genuinely full waitlisted event and never waitlists below capacity', async () => {
    await seed({ reset: true });
    const events = await Event.find();
    expect(
      events.some((e) => e.maxCapacity != null && e.currentRegistrations === e.maxCapacity && e.waitlistEnabled && e.waitlistCount > 0),
    ).toBe(true);
    expect(events.filter((e) => e.waitlistCount > 0 && e.currentRegistrations < (e.maxCapacity ?? Infinity))).toEqual([]);
    expect(events.some((e) => e.maxCapacity != null && e.currentRegistrations === e.maxCapacity - 1)).toBe(true);
  });

  it('leaves the student persona without any elevated club role', async () => {
    await seed({ reset: true });
    const student = await User.findOne({ email: 'student@episup.edu' });
    expect(await Membership.countDocuments({ userId: student!._id, role: { $in: ['president', 'officer'] } })).toBe(0);
    expect(await Club.countDocuments({ $or: [{ presidentId: student!._id }, { createdBy: student!._id }] })).toBe(0);
    expect(await Membership.countDocuments({ userId: student!._id })).toBeGreaterThan(0);
  });

  it('hashes the demo password at the shared bcrypt cost', async () => {
    await seed({ reset: true });
    const u = await User.findOne({ email: DEMO_ACCOUNTS[0]!.email }).select('+passwordHash');
    expect(bcrypt.getRounds(u!.passwordHash)).toBe(BCRYPT_COST);
  });

  it('refuses to seed in production unless forced', async () => {
    await seed({ reset: true });
    const before = await counts();
    const prev = env.NODE_ENV;
    env.NODE_ENV = 'production';
    try {
      await expect(seed({ reset: true })).rejects.toThrow(/production/);
      expect(await counts()).toEqual(before);
      await expect(seed({ reset: false, force: true })).resolves.toBeUndefined();
    } finally {
      env.NODE_ENV = prev;
    }
  });

  it('seeds two pending clubs and maps audit logs onto the real shape', async () => {
    await seed({ reset: true });
    expect(await Club.countDocuments({ approvalStatus: 'pending' })).toBe(2);
    const log = await AuditLog.findOne();
    expect(log?.actorName).toBeTruthy();
    expect(log?.targetType).toBeTruthy();
    expect(log?.summary).toBeTruthy();
  });

  it('leaves every seeded event with currentRegistrations equal to its confirmed registration count', async () => {
    await seed({ reset: true });
    await seed({ reset: false });
    for (const e of await Event.find()) {
      const confirmed = await Registration.countDocuments({ eventId: e._id, status: 'confirmed' });
      const waitlisted = await Registration.countDocuments({ eventId: e._id, status: 'waitlisted' });
      expect(e.currentRegistrations).toBe(confirmed);
      expect(e.waitlistCount).toBe(waitlisted);
    }
    for (const c of await Club.find()) {
      expect(c.memberCount).toBe(await Membership.countDocuments({ clubId: c._id, status: 'active' }));
    }
  });
});
