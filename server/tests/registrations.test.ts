import { Types } from 'mongoose';
import { signAccessToken } from '../src/lib/tokens';
import { Club, Event, Membership, Notification, Registration, User } from '../src/models';
import { testApp } from './helpers/app';
import { withDb } from './helpers/db';
import '../src/db/plugins';

jest.setTimeout(20000);
withDb();

let n = 0;

async function makeUser(role: 'student' | 'faculty' | 'admin' = 'student') {
  n += 1;
  const u = await User.create({ email: `reg${n}@episup.edu`, passwordHash: 'x', firstName: 'Reg', lastName: String(n), role });
  return { id: String(u._id), auth: `Bearer ${signAccessToken(u)}` };
}

async function makeEvent(organizerId: string, over: Record<string, unknown> = {}) {
  n += 1;
  const e = await Event.create({
    title: `Event ${n}`,
    description: 'desc',
    category: 'academic',
    status: 'published',
    startDate: new Date('2027-03-01T10:00:00.000Z'),
    endDate: new Date('2027-03-01T12:00:00.000Z'),
    location: 'Hall',
    organizerId,
    organizerName: 'Org',
    maxCapacity: 2,
    waitlistEnabled: true,
    ...over,
  });
  return String(e._id);
}

const register = (eventId: string, auth: string) => testApp().post(`/api/events/${eventId}/register`).set('Authorization', auth);
const cancel = (eventId: string, auth: string) => testApp().delete(`/api/events/${eventId}/register`).set('Authorization', auth);
const counters = async (id: string) => {
  const e = await Event.findById(id).lean();
  return { current: e!.currentRegistrations, waitlist: e!.waitlistCount };
};

describe('registrations', () => {
  it('registers the caller and increments currentRegistrations by exactly one', async () => {
    const org = await makeUser('faculty');
    const u = await makeUser();
    const ev = await makeEvent(org.id);
    const res = await register(ev, u.auth);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ eventId: ev, userId: u.id, status: 'confirmed' });
    expect(await counters(ev)).toEqual({ current: 1, waitlist: 0 });
  });

  it('issues a ticketCode on a confirmed registration', async () => {
    const org = await makeUser('faculty');
    const u = await makeUser();
    const ev = await makeEvent(org.id);
    const res = await register(ev, u.auth);
    expect(res.body.ticketCode).toMatch(/^REG-[0-9A-F]{8}$/);
    expect(res.body.waitlistPosition).toBeUndefined();
    const mine = await testApp().get('/api/me/registrations').set('Authorization', u.auth);
    expect(mine.body.map((r: { ticketCode: string }) => r.ticketCode)).toEqual([res.body.ticketCode]);
  });

  it('returns 409 ALREADY_REGISTERED on a second registration by the same user', async () => {
    const org = await makeUser('faculty');
    const u = await makeUser();
    const ev = await makeEvent(org.id);
    await register(ev, u.auth);
    const again = await register(ev, u.auth);
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('ALREADY_REGISTERED');
    expect(await counters(ev)).toEqual({ current: 1, waitlist: 0 });
    expect(await Registration.countDocuments({ eventId: ev })).toBe(1);
  });

  it('waitlists with an ascending waitlistPosition when the event is full and waitlistEnabled', async () => {
    const org = await makeUser('faculty');
    const ev = await makeEvent(org.id, { maxCapacity: 1 });
    await register(ev, (await makeUser()).auth);
    const w1 = await register(ev, (await makeUser()).auth);
    const w2 = await register(ev, (await makeUser()).auth);
    expect(w1.status).toBe(201);
    expect(w1.body).toMatchObject({ status: 'waitlisted', waitlistPosition: 1 });
    expect(w1.body.ticketCode).toBeUndefined();
    expect(w2.body).toMatchObject({ status: 'waitlisted', waitlistPosition: 2 });
    expect(await counters(ev)).toEqual({ current: 1, waitlist: 2 });
  });

  it('returns 409 EVENT_FULL when the event is full and waitlistEnabled is false', async () => {
    const org = await makeUser('faculty');
    const ev = await makeEvent(org.id, { maxCapacity: 1, waitlistEnabled: false });
    await register(ev, (await makeUser()).auth);
    const late = await register(ev, (await makeUser()).auth);
    expect(late.status).toBe(409);
    expect(late.body.code).toBe('EVENT_FULL');
    expect(await counters(ev)).toEqual({ current: 1, waitlist: 0 });
    expect(await Registration.countDocuments({ eventId: ev })).toBe(1);
  });

  it('treats maxCapacity null as unlimited and maxCapacity 0 as full', async () => {
    const org = await makeUser('faculty');
    const open = await makeEvent(org.id, { maxCapacity: null });
    for (let i = 0; i < 3; i++) expect((await register(open, (await makeUser()).auth)).body.status).toBe('confirmed');
    expect((await counters(open)).current).toBe(3);

    // The API rejects 0, so this is data the model's validators never saw.
    const zero = await makeEvent(org.id, { waitlistEnabled: false });
    await Event.collection.updateOne({ _id: new Types.ObjectId(zero) }, { $set: { maxCapacity: 0 } });
    const res = await register(zero, (await makeUser()).auth);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('EVENT_FULL');
  });

  it('cancels by setting status to "cancelled", not by deleting the row', async () => {
    const org = await makeUser('faculty');
    const u = await makeUser();
    const ev = await makeEvent(org.id);
    await register(ev, u.auth);
    const res = await cancel(ev, u.auth);
    expect(res.status).toBe(204);
    const row = await Registration.findOne({ eventId: ev, userId: u.id }).lean();
    expect(row?.status).toBe('cancelled');
    const again = await cancel(ev, u.auth);
    expect(again.status).toBe(404);
  });

  it('decrements currentRegistrations on cancelling a confirmed registration', async () => {
    const org = await makeUser('faculty');
    const u = await makeUser();
    const ev = await makeEvent(org.id);
    await register(ev, u.auth);
    await register(ev, (await makeUser()).auth);
    await cancel(ev, u.auth);
    expect(await counters(ev)).toEqual({ current: 1, waitlist: 0 });
  });

  it('decrements waitlistCount on cancelling a waitlisted registration', async () => {
    const org = await makeUser('faculty');
    const ev = await makeEvent(org.id, { maxCapacity: 1 });
    await register(ev, (await makeUser()).auth);
    const w = await makeUser();
    await register(ev, w.auth);
    expect((await counters(ev)).waitlist).toBe(1);
    await cancel(ev, w.auth);
    expect(await counters(ev)).toEqual({ current: 1, waitlist: 0 });
    const row = await Registration.findOne({ eventId: ev, userId: w.id }).lean();
    expect(row?.status).toBe('cancelled');
    expect(row?.waitlistPosition).toBeUndefined();
  });

  it('promotes the lowest waitlistPosition on cancellation and emits waitlist_promoted', async () => {
    const org = await makeUser('faculty');
    const ev = await makeEvent(org.id, { maxCapacity: 1 });
    const holder = await makeUser();
    const w1 = await makeUser();
    const w2 = await makeUser();
    const w3 = await makeUser();
    await register(ev, holder.auth);
    await register(ev, w1.auth);
    await register(ev, w2.auth);
    await register(ev, w3.auth);

    // Dropping a middle waitlister must not disturb who is first.
    await cancel(ev, w2.auth);
    await cancel(ev, holder.auth);

    expect((await Registration.findOne({ eventId: ev, userId: w1.id }).lean())?.status).toBe('confirmed');
    expect((await Registration.findOne({ eventId: ev, userId: w3.id }).lean())?.status).toBe('waitlisted');
    expect(await counters(ev)).toEqual({ current: 1, waitlist: 1 });
    const notes = await Notification.find({ type: 'waitlist_promoted' }).lean();
    expect(notes.map((x) => String(x.userId))).toEqual([w1.id]);

    // Positions are sparse on disk but reported densely: w3 was stored at 3 and is now first in line.
    const mine = await testApp().get('/api/me/registrations').set('Authorization', w3.auth);
    expect(mine.body[0]).toMatchObject({ status: 'waitlisted', waitlistPosition: 1 });
    const promoted = await testApp().get('/api/me/registrations').set('Authorization', w1.auth);
    expect(promoted.body[0].ticketCode).toBeDefined();
    expect(promoted.body[0].waitlistPosition).toBeUndefined();
  });

  it('re-activates a cancelled registration in place rather than inserting a second row', async () => {
    const org = await makeUser('faculty');
    const u = await makeUser();
    const ev = await makeEvent(org.id);
    const first = await register(ev, u.auth);
    await cancel(ev, u.auth);
    const second = await register(ev, u.auth);
    expect(second.status).toBe(201);
    expect(second.body.status).toBe('confirmed');
    expect(second.body.id).toBe(first.body.id);
    expect(await Registration.countDocuments({ eventId: ev, userId: u.id })).toBe(1);
    expect(await counters(ev)).toEqual({ current: 1, waitlist: 0 });
  });

  it('returns 404 for registering to a non-existent event', async () => {
    const u = await makeUser();
    expect((await register(String(new Types.ObjectId()), u.auth)).status).toBe(404);
    expect((await register('nope', u.auth)).status).toBe(404);
  });

  it('returns 401 for registering with no token, and never accepts a userId from the body', async () => {
    const org = await makeUser('faculty');
    const u = await makeUser();
    const victim = await makeUser();
    const ev = await makeEvent(org.id);
    expect((await testApp().post(`/api/events/${ev}/register`)).status).toBe(401);
    const res = await register(ev, u.auth).send({ userId: victim.id });
    expect(res.status).toBe(201);
    expect(res.body.userId).toBe(u.id);
    expect(await Registration.countDocuments({ eventId: ev, userId: victim.id })).toBe(0);
  });

  it('rejects check-in by a non-organizer with 403', async () => {
    const org = await makeUser('faculty');
    const u = await makeUser();
    const other = await makeUser();
    const ev = await makeEvent(org.id);
    await register(ev, u.auth);
    const denied = await testApp().post(`/api/events/${ev}/check-in`).set('Authorization', other.auth).send({ userId: u.id });
    expect(denied.status).toBe(403);
    const list = await testApp().get(`/api/events/${ev}/registrations`).set('Authorization', other.auth);
    expect(list.status).toBe(403);

    const ok = await testApp().post(`/api/events/${ev}/check-in`).set('Authorization', org.auth).send({ userId: u.id });
    expect(ok.status).toBe(200);
    expect(ok.body.checkedInAt).toEqual(expect.any(String));
    const all = await testApp().get(`/api/events/${ev}/registrations`).set('Authorization', org.auth);
    expect(all.body).toHaveLength(1);
  });

  it('lets a club president check in for a club event', async () => {
    const president = await makeUser();
    const u = await makeUser();
    const club = await Club.create({
      name: 'C',
      description: 'd',
      category: 'tech',
      presidentId: president.id,
      presidentName: 'P',
      createdBy: president.id,
      approvalStatus: 'approved',
    });
    await Membership.create({ clubId: club._id, userId: president.id, role: 'president', status: 'active' });
    const org = await makeUser('faculty');
    const ev = await makeEvent(org.id, { clubId: club._id, clubName: 'C' });
    await register(ev, u.auth);
    const ok = await testApp().post(`/api/events/${ev}/check-in`).set('Authorization', president.auth).send({ userId: u.id });
    expect(ok.status).toBe(200);
  });
});
