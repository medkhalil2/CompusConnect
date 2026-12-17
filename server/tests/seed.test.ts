import bcrypt from 'bcryptjs';
import { withDb } from './helpers/db';
import { env } from '../src/config/env';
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
