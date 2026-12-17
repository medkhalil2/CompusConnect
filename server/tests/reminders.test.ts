import { publishDueAnnouncements, runReminderScan } from '../src/jobs/reminders';
import { signAccessToken } from '../src/lib/tokens';
import { Announcement, Event, Notification, Registration, User } from '../src/models';
import { testApp } from './helpers/app';
import { withDb } from './helpers/db';
import '../src/db/plugins';

jest.setTimeout(20000);
withDb();

let n = 0;
const NOW = new Date('2027-05-10T12:00:00Z');
const hoursFrom = (h: number) => new Date(NOW.getTime() + h * 3600_000);

async function makeUser(role: 'student' | 'faculty' = 'student', preferences?: Record<string, boolean>) {
  n += 1;
  const u = await User.create({ email: `rm${n}@episup.edu`, passwordHash: 'x', firstName: 'Rae', lastName: String(n), role, ...(preferences && { preferences }) });
  return { id: String(u._id), auth: `Bearer ${signAccessToken(u)}` };
}

async function makeEvent(organizerId: string, startsInHours: number, over: Record<string, unknown> = {}) {
  n += 1;
  const start = hoursFrom(startsInHours);
  const e = await Event.create({
    title: `Event ${n}`, description: 'd', category: 'academic', status: 'published', startDate: start,
    endDate: new Date(start.getTime() + 3600_000), location: 'Hall', organizerId, organizerName: 'O', ...over,
  });
  return String(e._id);
}

const register = (eventId: string, userId: string, status: 'confirmed' | 'waitlisted' | 'cancelled' = 'confirmed') => {
  n += 1;
  return Registration.create({ eventId, userId, status, ticketCode: `R${n}`, ...(status === 'waitlisted' && { waitlistPosition: 1 }) });
};

describe('runReminderScan', () => {
  it('creates an event_reminder for confirmed registrants of an event starting within 24 hours', async () => {
    const org = await makeUser('faculty');
    const confirmed = await makeUser();
    const waitlisted = await makeUser();
    const eventId = await makeEvent(org.id, 5);
    await register(eventId, confirmed.id);
    await register(eventId, waitlisted.id, 'waitlisted');

    expect(await runReminderScan(NOW)).toBe(1);
    const mine = await Notification.find({ userId: confirmed.id }).lean();
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ type: 'event_reminder', data: { eventId } });
    expect(await Notification.countDocuments({ userId: waitlisted.id })).toBe(0);
  });

  it('stamps reminderSentAt so a second scan sends nothing', async () => {
    const org = await makeUser('faculty');
    const reg = await makeUser();
    const eventId = await makeEvent(org.id, 5);
    await register(eventId, reg.id);

    expect(await runReminderScan(NOW)).toBe(1);
    expect((await Event.findById(eventId).lean())?.reminderSentAt).toEqual(NOW);
    expect(await runReminderScan(new Date(NOW.getTime() + 60_000))).toBe(0);
    expect(await Notification.countDocuments({ userId: reg.id })).toBe(1);
  });

  it('ignores events outside the 24-hour window and cancelled events', async () => {
    const org = await makeUser('faculty');
    const reg = await makeUser();
    const far = await makeEvent(org.id, 30);
    const past = await makeEvent(org.id, -2);
    const cancelled = await makeEvent(org.id, 5, { status: 'cancelled' });
    for (const id of [far, past, cancelled]) await register(id, reg.id);

    expect(await runReminderScan(NOW)).toBe(0);
    expect(await Notification.countDocuments({})).toBe(0);
    // The far event is picked up once it enters the window.
    expect(await runReminderScan(hoursFrom(10))).toBe(1);
  });

  it('respects the registrant event-reminder preference', async () => {
    const org = await makeUser('faculty');
    const quiet = await makeUser('student', { emailEventReminders: false });
    const loud = await makeUser();
    const eventId = await makeEvent(org.id, 5);
    await register(eventId, quiet.id);
    await register(eventId, loud.id);
    await runReminderScan(NOW);
    expect(await Notification.countDocuments({ userId: quiet.id })).toBe(0);
    expect(await Notification.countDocuments({ userId: loud.id })).toBe(1);
  });
});

describe('scheduled announcements', () => {
  it('does not notify at creation for a future publishAt, and notifies once when it comes due', async () => {
    const fac = await makeUser('faculty');
    const reader = await makeUser();
    const publishAt = new Date(Date.now() + 3600_000);
    const res = await testApp().post('/api/announcements').set('Authorization', fac.auth)
      .send({ title: 'Later', content: 'x', type: 'global', publishAt: publishAt.toISOString() });
    expect(res.status).toBe(201);
    expect(await Notification.countDocuments({ userId: reader.id })).toBe(0);

    expect(await publishDueAnnouncements(new Date(publishAt.getTime() - 1000))).toBe(0);
    expect(await publishDueAnnouncements(new Date(publishAt.getTime() + 1000))).toBe(1);
    expect(await Notification.countDocuments({ userId: reader.id, type: 'announcement_published' })).toBe(1);
    // Idempotent: the claim is cleared, so a second pass sends nothing.
    expect(await publishDueAnnouncements(new Date(publishAt.getTime() + 2000))).toBe(0);
    expect(await Notification.countDocuments({ userId: reader.id })).toBe(1);
  });

  it('never re-notifies announcements published before the scan existed', async () => {
    const fac = await makeUser('faculty');
    await makeUser();
    await Announcement.create({ title: 'Old', content: 'x', type: 'global', authorId: fac.id, authorName: 'A', authorRole: 'faculty', publishAt: new Date('2020-01-01') });
    expect(await publishDueAnnouncements(NOW)).toBe(0);
    expect(await Notification.countDocuments({})).toBe(0);
  });
});
