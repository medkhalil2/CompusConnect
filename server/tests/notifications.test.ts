import { signAccessToken } from '../src/lib/tokens';
import { Club, Event, Membership, Notification, Registration, User } from '../src/models';
import { testApp } from './helpers/app';
import { withDb } from './helpers/db';
import '../src/db/plugins';

jest.setTimeout(20000);
withDb();

type Role = 'student' | 'faculty' | 'admin';
let n = 0;

async function makeUser(role: Role = 'student', preferences?: Record<string, boolean>) {
  n += 1;
  const u = await User.create({ email: `nt${n}@episup.edu`, passwordHash: 'x', firstName: 'Nia', lastName: String(n), role, ...(preferences && { preferences }) });
  return { id: String(u._id), auth: `Bearer ${signAccessToken(u)}` };
}
type Person = Awaited<ReturnType<typeof makeUser>>;

async function makeClub(president: Person) {
  n += 1;
  const club = await Club.create({
    name: `Club ${n}`, description: 'd', category: 'tech', presidentId: president.id, presidentName: 'P', createdBy: president.id, approvalStatus: 'approved',
  });
  await Membership.create({ clubId: club._id, userId: president.id, role: 'president', status: 'active' });
  return String(club._id);
}

async function makeEvent(organizer: Person) {
  n += 1;
  const e = await Event.create({
    title: `Event ${n}`, description: 'd', category: 'academic', status: 'published', startDate: new Date('2027-03-01T10:00:00Z'),
    endDate: new Date('2027-03-01T12:00:00Z'), location: 'Hall', organizerId: organizer.id, organizerName: 'O',
  });
  return String(e._id);
}

async function give(userId: string, count: number, over: Record<string, unknown> = {}) {
  for (let i = 0; i < count; i++) {
    n += 1;
    await Notification.create({ userId, type: 'system', title: `T${n}`, message: 'm', ...over });
  }
}

const get = (auth: string, path: string) => testApp().get(`/api/notifications${path}`).set('Authorization', auth);
const types = async (userId: string) => (await Notification.find({ userId }).lean()).map((x) => x.type).sort();

describe('notifications feed', () => {
  it('returns only the caller own notifications, never another user', async () => {
    const a = await makeUser();
    const b = await makeUser();
    await give(a.id, 2);
    await give(b.id, 3);
    const res = await get(a.auth, '');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.data).toHaveLength(2);
    for (const row of res.body.data) {
      expect(row.userId).toBe(a.id);
      expect(row).not.toHaveProperty('_id');
      expect(row).not.toHaveProperty('__v');
    }
    expect((await get(a.auth, '/unread')).body).toEqual({ count: 2 });
    expect((await get(b.auth, '/unread')).body).toEqual({ count: 3 });
  });

  it('paginates: page 2 returns the next slice, not an empty array', async () => {
    const a = await makeUser();
    await give(a.id, 5);
    const p1 = await get(a.auth, '?limit=3&page=1');
    const p2 = await get(a.auth, '?limit=3&page=2');
    expect(p1.body.data).toHaveLength(3);
    expect(p2.body).toMatchObject({ page: 2, limit: 3, total: 5, totalPages: 2 });
    expect(p2.body.data).toHaveLength(2);
    const ids = [...p1.body.data, ...p2.body.data].map((x: { id: string }) => x.id);
    expect(new Set(ids).size).toBe(5);
    // An out-of-range page reports the page actually served.
    expect((await get(a.auth, '?limit=3&page=99')).body.page).toBe(2);
  });

  it('marks one as read and marks all as read, and both are owner-scoped', async () => {
    const a = await makeUser();
    const b = await makeUser();
    await give(a.id, 3);
    await give(b.id, 2);
    const [first] = (await get(a.auth, '')).body.data;
    const one = await testApp().patch(`/api/notifications/${first.id}/read`).set('Authorization', a.auth);
    expect(one.status).toBe(200);
    expect(one.body).toMatchObject({ id: first.id, isRead: true });
    expect(typeof one.body.readAt).toBe('string');
    expect((await get(a.auth, '/unread')).body.count).toBe(2);

    const all = await testApp().patch('/api/notifications/read-all').set('Authorization', a.auth);
    expect(all.status).toBe(200);
    expect((await get(a.auth, '/unread')).body.count).toBe(0);
    expect((await get(b.auth, '/unread')).body.count).toBe(2);
  });

  it('returns 404 when marking or deleting another user notification', async () => {
    const a = await makeUser();
    const b = await makeUser();
    await give(b.id, 1);
    const [theirs] = (await get(b.auth, '')).body.data;
    expect((await testApp().patch(`/api/notifications/${theirs.id}/read`).set('Authorization', a.auth)).status).toBe(404);
    expect((await testApp().delete(`/api/notifications/${theirs.id}`).set('Authorization', a.auth)).status).toBe(404);
    expect((await get(b.auth, '/unread')).body.count).toBe(1);
    expect((await testApp().delete(`/api/notifications/${theirs.id}`).set('Authorization', b.auth)).status).toBe(204);
    expect((await get(b.auth, '')).body.total).toBe(0);
  });

  it('rejects unauthenticated requests', async () => {
    expect((await testApp().get('/api/notifications')).status).toBe(401);
    expect((await testApp().get('/api/me/preferences')).status).toBe(401);
  });
});

describe('notification fan-out', () => {
  it('fans out club_announcement to active members only, skipping pending and rejected', async () => {
    const fac = await makeUser('student');
    const active = await makeUser();
    const pending = await makeUser();
    const rejected = await makeUser();
    const outsider = await makeUser();
    const clubId = await makeClub(fac);
    await Membership.create({ clubId, userId: active.id, role: 'member', status: 'active' });
    await Membership.create({ clubId, userId: pending.id, role: 'member', status: 'pending' });
    await Membership.create({ clubId, userId: rejected.id, role: 'member', status: 'rejected' });

    const res = await testApp().post('/api/announcements').set('Authorization', fac.auth).send({ title: 'Meet', content: 'Tonight', type: 'club', clubId });
    expect(res.status).toBe(201);
    expect(await types(active.id)).toEqual(['club_announcement']);
    expect(await types(pending.id)).toEqual([]);
    expect(await types(rejected.id)).toEqual([]);
    expect(await types(outsider.id)).toEqual([]);
  });

  it('fans out announcement_published to every user for a global announcement', async () => {
    const fac = await makeUser('faculty');
    const a = await makeUser();
    const b = await makeUser();
    const res = await testApp().post('/api/announcements').set('Authorization', fac.auth).send({ title: 'Closed', content: 'Snow', type: 'global' });
    expect(res.status).toBe(201);
    expect(await types(a.id)).toEqual(['announcement_published']);
    expect(await types(b.id)).toEqual(['announcement_published']);
  });

  it('fans out event_updated to confirmed and waitlisted registrants when the start date changes', async () => {
    const org = await makeUser('faculty');
    const confirmed = await makeUser();
    const waitlisted = await makeUser();
    const cancelled = await makeUser();
    const bystander = await makeUser();
    const eventId = await makeEvent(org);
    await Registration.create({ eventId, userId: confirmed.id, status: 'confirmed', ticketCode: 'A1' });
    await Registration.create({ eventId, userId: waitlisted.id, status: 'waitlisted', waitlistPosition: 1, ticketCode: 'A2' });
    await Registration.create({ eventId, userId: cancelled.id, status: 'cancelled', ticketCode: 'A3' });

    const res = await testApp().patch(`/api/events/${eventId}`).set('Authorization', org.auth)
      .send({ startDate: '2027-03-02T10:00:00.000Z', endDate: '2027-03-02T12:00:00.000Z' });
    expect(res.status).toBe(200);
    expect(await types(confirmed.id)).toEqual(['event_updated']);
    expect(await types(waitlisted.id)).toEqual(['event_updated']);
    expect(await types(cancelled.id)).toEqual([]);
    expect(await types(bystander.id)).toEqual([]);
  });

  it('fans out event_cancelled when the event is cancelled', async () => {
    const org = await makeUser('faculty');
    const reg = await makeUser();
    const eventId = await makeEvent(org);
    await Registration.create({ eventId, userId: reg.id, status: 'confirmed', ticketCode: 'B1' });
    const res = await testApp().patch(`/api/events/${eventId}`).set('Authorization', org.auth).send({ status: 'cancelled' });
    expect(res.status).toBe(200);
    expect(await types(reg.id)).toEqual(['event_cancelled']);
  });

  it('does not fan out event_updated when only the description changes', async () => {
    const org = await makeUser('faculty');
    const reg = await makeUser();
    const eventId = await makeEvent(org);
    await Registration.create({ eventId, userId: reg.id, status: 'confirmed', ticketCode: 'C1' });
    const res = await testApp().patch(`/api/events/${eventId}`).set('Authorization', org.auth)
      // The same start date resent alongside the edit is not a change either.
      .send({ description: 'A new description', startDate: '2027-03-01T10:00:00.000Z' });
    expect(res.status).toBe(200);
    expect(await Notification.countDocuments({})).toBe(0);
  });

  it('notifies the registrant on a confirmed registration and on the waitlist', async () => {
    const org = await makeUser('faculty');
    const first = await makeUser();
    const second = await makeUser();
    const eventId = await makeEvent(org);
    await Event.updateOne({ _id: eventId }, { $set: { maxCapacity: 1, waitlistEnabled: true } });
    expect((await testApp().post(`/api/events/${eventId}/register`).set('Authorization', first.auth)).status).toBe(201);
    expect((await testApp().post(`/api/events/${eventId}/register`).set('Authorization', second.auth)).status).toBe(201);
    const a = await Notification.findOne({ userId: first.id }).lean();
    const b = await Notification.findOne({ userId: second.id }).lean();
    expect(a).toMatchObject({ type: 'event_registration', data: { eventId } });
    expect(b?.type).toBe('event_registration');
    expect(b?.message).toMatch(/waitlist/i);
    expect(await Notification.countDocuments({ userId: first.id })).toBe(1);

    // The first cancels: the waitlisted user is promoted and told so.
    expect((await testApp().delete(`/api/events/${eventId}/register`).set('Authorization', first.auth)).status).toBe(204);
    expect(await types(second.id)).toEqual(['event_registration', 'waitlist_promoted']);
  });

  it('notifies the applicant when a membership is approved or rejected', async () => {
    const pres = await makeUser();
    const yes = await makeUser();
    const no = await makeUser();
    const clubId = await makeClub(pres);
    const mYes = await Membership.create({ clubId, userId: yes.id, role: 'member', status: 'pending' });
    const mNo = await Membership.create({ clubId, userId: no.id, role: 'member', status: 'pending' });
    const decide = (id: unknown, status: string) =>
      testApp().patch(`/api/clubs/${clubId}/members/${String(id)}`).set('Authorization', pres.auth).send({ status });
    expect((await decide(mYes._id, 'active')).status).toBe(200);
    expect((await decide(mNo._id, 'rejected')).status).toBe(200);
    const y = await Notification.findOne({ userId: yes.id }).lean();
    const x = await Notification.findOne({ userId: no.id }).lean();
    expect(y).toMatchObject({ type: 'club_invitation', data: { clubId } });
    expect(x?.type).toBe('club_invitation');
    expect(y?.message).not.toEqual(x?.message);
  });

  it('skips a recipient whose preferences disable that notification type', async () => {
    const pres = await makeUser();
    const quiet = await makeUser('student', { emailClubAnnouncements: false });
    const loud = await makeUser();
    const clubId = await makeClub(pres);
    await Membership.create({ clubId, userId: quiet.id, role: 'member', status: 'active' });
    await Membership.create({ clubId, userId: loud.id, role: 'member', status: 'active' });
    await testApp().post('/api/announcements').set('Authorization', pres.auth).send({ title: 'Meet', content: 'x', type: 'club', clubId });
    expect(await types(quiet.id)).toEqual([]);
    expect(await types(loud.id)).toEqual(['club_announcement']);
  });

  it('skips every gated type when the master switch emailAll is off', async () => {
    const pres = await makeUser();
    const off = await makeUser('student', { emailAll: false });
    const clubId = await makeClub(pres);
    await Membership.create({ clubId, userId: off.id, role: 'member', status: 'active' });
    await testApp().post('/api/announcements').set('Authorization', pres.auth).send({ title: 'Meet', content: 'x', type: 'club', clubId });
    expect(await types(off.id)).toEqual([]);
  });
});

describe('preferences', () => {
  it('PATCH /api/me/preferences persists and is reflected by GET', async () => {
    const u = await makeUser();
    const before = await testApp().get('/api/me/preferences').set('Authorization', u.auth);
    expect(before.status).toBe(200);
    expect(before.body).toEqual({
      emailAll: true, emailEventReminders: true, emailClubAnnouncements: true, emailWaitlist: true, emailDigest: false, pushEnabled: false,
    });
    const patched = await testApp().patch('/api/me/preferences').set('Authorization', u.auth).send({ emailDigest: true, emailWaitlist: false });
    expect(patched.status).toBe(200);
    expect(patched.body).toMatchObject({ emailDigest: true, emailWaitlist: false, emailAll: true });
    const after = await testApp().get('/api/me/preferences').set('Authorization', u.auth);
    expect(after.body).toEqual(patched.body);
    expect(after.body).not.toHaveProperty('_id');
  });

  it('rejects a non-boolean preference and ignores unknown keys', async () => {
    const u = await makeUser();
    expect((await testApp().patch('/api/me/preferences').set('Authorization', u.auth).send({ emailAll: 'no' })).status).toBe(400);
    const res = await testApp().patch('/api/me/preferences').set('Authorization', u.auth).send({ role: 'admin', pushEnabled: true });
    expect(res.status).toBe(200);
    expect(await User.findById(u.id).lean().then((x) => x?.role)).toBe('student');
  });
});
