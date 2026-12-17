import { Types } from 'mongoose';
import { signAccessToken } from '../src/lib/tokens';
import { AuditLog, Club, Event, Membership, Notification, Registration, User } from '../src/models';
import { testApp } from './helpers/app';
import { withDb } from './helpers/db';
import '../src/db/plugins';

jest.setTimeout(20000);
withDb();

type Role = 'student' | 'faculty' | 'admin';
let n = 0;

async function makeUser(role: Role = 'student') {
  n += 1;
  const u = await User.create({ email: `ev${n}@episup.edu`, passwordHash: 'x', firstName: 'Eve', lastName: String(n), role });
  return { id: String(u._id), auth: `Bearer ${signAccessToken(u)}` };
}

async function makeClub(presidentId: string, memberRole?: 'officer' | 'president', member?: string) {
  n += 1;
  const club = await Club.create({
    name: `Club ${n}`,
    description: 'd',
    category: 'tech',
    presidentId,
    presidentName: 'P',
    createdBy: presidentId,
    approvalStatus: 'approved',
  });
  await Membership.create({ clubId: club._id, userId: presidentId, role: 'president', status: 'active' });
  if (member && memberRole) await Membership.create({ clubId: club._id, userId: member, role: memberRole, status: 'active' });
  return String(club._id);
}

const start = new Date('2027-03-01T10:00:00.000Z');
const end = new Date('2027-03-01T12:00:00.000Z');

async function makeEvent(organizerId: string, over: Record<string, unknown> = {}) {
  n += 1;
  return Event.create({
    title: `Event ${n}`,
    description: 'desc',
    category: 'academic',
    status: 'published',
    startDate: start,
    endDate: end,
    location: 'Hall',
    organizerId,
    organizerName: 'Org',
    ...over,
  });
}

const body = (over: Record<string, unknown> = {}) => ({
  title: 'New event',
  description: 'About',
  category: 'workshop',
  startDate: start.toISOString(),
  endDate: end.toISOString(),
  location: 'Lab',
  ...over,
});

describe('events', () => {
  it('lists only published events for a student and includes the caller drafts for their organizer', async () => {
    const org = await makeUser('faculty');
    const other = await makeUser('faculty');
    const student = await makeUser();
    await makeEvent(org.id, { title: 'Public' });
    await makeEvent(org.id, { title: 'Mine draft', status: 'draft' });
    await makeEvent(other.id, { title: 'Their draft', status: 'draft' });

    const asStudent = await testApp().get('/api/events').set('Authorization', student.auth);
    expect(asStudent.status).toBe(200);
    expect(asStudent.body.data.map((e: { title: string }) => e.title)).toEqual(['Public']);

    const asOrganizer = await testApp().get('/api/events').set('Authorization', org.auth);
    expect(asOrganizer.body.data.map((e: { title: string }) => e.title).sort()).toEqual(['Mine draft', 'Public']);

    const draftsOnly = await testApp().get('/api/events?status=draft').set('Authorization', org.auth);
    expect(draftsOnly.body.data.map((e: { title: string }) => e.title)).toEqual(['Mine draft']);

    const studentDrafts = await testApp().get('/api/events?status=draft').set('Authorization', student.auth);
    expect(studentDrafts.body.total).toBe(0);
  });

  it('applies the category, clubId and search filters', async () => {
    const org = await makeUser('faculty');
    const viewer = await makeUser();
    const clubId = await makeClub(org.id);
    await makeEvent(org.id, { title: 'Robotics night', category: 'workshop', clubId, tags: ['robots'] });
    await makeEvent(org.id, { title: 'Poetry slam', category: 'cultural', description: 'verses' });

    const cat = await testApp().get('/api/events?category=cultural').set('Authorization', viewer.auth);
    expect(cat.body.data.map((e: { title: string }) => e.title)).toEqual(['Poetry slam']);

    const club = await testApp().get(`/api/events?clubId=${clubId}`).set('Authorization', viewer.auth);
    expect(club.body.data.map((e: { title: string }) => e.title)).toEqual(['Robotics night']);

    const clubRoute = await testApp().get(`/api/clubs/${clubId}/events`).set('Authorization', viewer.auth);
    expect(clubRoute.status).toBe(200);
    expect(clubRoute.body.data.map((e: { title: string }) => e.title)).toEqual(['Robotics night']);

    await Event.syncIndexes();
    const search = await testApp().get('/api/events?search=robots').set('Authorization', viewer.auth);
    expect(search.body.data.map((e: { title: string }) => e.title)).toEqual(['Robotics night']);
  });

  it('clamps limit to 100 and page to the last page, reporting the page actually served', async () => {
    const org = await makeUser('faculty');
    for (let i = 0; i < 5; i++) await makeEvent(org.id);

    const big = await testApp().get('/api/events?limit=1000').set('Authorization', org.auth);
    expect(big.body.limit).toBe(100);

    const low = await testApp().get('/api/events?limit=0&page=-3').set('Authorization', org.auth);
    expect(low.body.limit).toBe(1);
    expect(low.body.page).toBe(1);

    const past = await testApp().get('/api/events?limit=2&page=99').set('Authorization', org.auth);
    expect(past.status).toBe(200);
    expect(past.body.page).toBe(3);
    expect(past.body.totalPages).toBe(3);
    expect(past.body.total).toBe(5);
    expect(past.body.data).toHaveLength(1);
  });

  it('returns an empty data array with page 1 and total 0 for a collection with no matches', async () => {
    const u = await makeUser();
    const res = await testApp().get('/api/events?page=99').set('Authorization', u.auth);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ data: [], total: 0, page: 1, totalPages: 0 });
  });

  it('returns 404 NOT_FOUND for an id that is not a valid ObjectId', async () => {
    const u = await makeUser();
    const res = await testApp().get('/api/events/not-an-id').set('Authorization', u.auth);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });

  it('returns 404 NOT_FOUND for a well-formed id with no document, never a different event', async () => {
    const org = await makeUser('faculty');
    await makeEvent(org.id);
    const res = await testApp().get(`/api/events/${new Types.ObjectId()}`).set('Authorization', org.auth);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
    expect(res.body.id).toBeUndefined();
  });

  it('rejects event creation by a student with 403', async () => {
    const student = await makeUser();
    const res = await testApp().post('/api/events').set('Authorization', student.auth).send(body());
    expect(res.status).toBe(403);
    expect(await Event.countDocuments()).toBe(0);

    const anon = await testApp().post('/api/events').send(body());
    expect(anon.status).toBe(401);
  });

  it('allows event creation by faculty and by a president of the named club', async () => {
    const faculty = await makeUser('faculty');
    const president = await makeUser();
    const clubId = await makeClub(president.id);

    const f = await testApp().post('/api/events').set('Authorization', faculty.auth).send(body());
    expect(f.status).toBe(201);
    expect(f.body.organizerId).toBe(faculty.id);
    expect(f.body._id).toBeUndefined();
    expect(f.body.__v).toBeUndefined();
    expect(f.body.slug).toBeUndefined();

    const p = await testApp().post('/api/events').set('Authorization', president.auth).send(body({ clubId }));
    expect(p.status).toBe(201);
    expect(p.body.clubId).toBe(clubId);
    expect(p.body.clubName).toMatch(/^Club /);

    const otherClub = await makeClub(faculty.id);
    const denied = await testApp().post('/api/events').set('Authorization', president.auth).send(body({ clubId: otherClub }));
    expect(denied.status).toBe(403);

    const missing = await testApp().post('/api/events').set('Authorization', faculty.auth).send(body({ clubId: String(new Types.ObjectId()) }));
    expect(missing.status).toBe(404);
  });

  it('rejects creation with endDate <= startDate with 400 INVALID_DATE_RANGE', async () => {
    const f = await makeUser('faculty');
    for (const endDate of [start.toISOString(), new Date(start.getTime() - 1000).toISOString()]) {
      const res = await testApp().post('/api/events').set('Authorization', f.auth).send(body({ endDate }));
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_DATE_RANGE');
    }
  });

  it('rejects creation with maxCapacity 0 or negative with 400, and accepts null as unlimited', async () => {
    const f = await makeUser('faculty');
    for (const maxCapacity of [0, -5]) {
      const res = await testApp().post('/api/events').set('Authorization', f.auth).send(body({ maxCapacity }));
      expect(res.status).toBe(400);
    }
    const ok = await testApp().post('/api/events').set('Authorization', f.auth).send(body({ maxCapacity: null }));
    expect(ok.status).toBe(201);
    expect(ok.body.maxCapacity).toBeNull();
    expect(ok.body.statusLabel).toBe('Open');
  });

  it('requires meetingUrl when isOnline is true', async () => {
    const f = await makeUser('faculty');
    const bad = await testApp().post('/api/events').set('Authorization', f.auth).send(body({ isOnline: true }));
    expect(bad.status).toBe(400);
    const ok = await testApp()
      .post('/api/events')
      .set('Authorization', f.auth)
      .send(body({ isOnline: true, meetingUrl: 'https://meet.example.com/x' }));
    expect(ok.status).toBe(201);

    const patch = await testApp().patch(`/api/events/${ok.body.id}`).set('Authorization', f.auth).send({ isOnline: false });
    expect(patch.status).toBe(200);
    const online = await makeEvent(f.id, { isOnline: false });
    const bad2 = await testApp().patch(`/api/events/${online.id}`).set('Authorization', f.auth).send({ isOnline: true });
    expect(bad2.status).toBe(400);
  });

  it('allows the organizer to patch the event and rejects an unrelated student with 403', async () => {
    const org = await makeUser('faculty');
    const student = await makeUser();
    const ev = await makeEvent(org.id, { title: 'Before' });

    const denied = await testApp().patch(`/api/events/${ev.id}`).set('Authorization', student.auth).send({ title: 'Hacked' });
    expect(denied.status).toBe(403);
    expect((await Event.findById(ev.id))!.title).toBe('Before');

    const ok = await testApp().patch(`/api/events/${ev.id}`).set('Authorization', org.auth).send({ title: 'After', organizerId: student.id });
    expect(ok.status).toBe(200);
    expect(ok.body.title).toBe('After');
    expect(ok.body.organizerId).toBe(org.id);

    const del = await testApp().delete(`/api/events/${ev.id}`).set('Authorization', student.auth);
    expect(del.status).toBe(403);
    const delOk = await testApp().delete(`/api/events/${ev.id}`).set('Authorization', org.auth);
    expect(delOk.status).toBe(204);
    expect(await Event.countDocuments()).toBe(0);
  });

  it('rejects lowering maxCapacity below currentRegistrations with 409 CAPACITY_BELOW_REGISTERED', async () => {
    const org = await makeUser('faculty');
    const ev = await makeEvent(org.id, { maxCapacity: 10, currentRegistrations: 6 });

    const res = await testApp().patch(`/api/events/${ev.id}`).set('Authorization', org.auth).send({ maxCapacity: 5 });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('CAPACITY_BELOW_REGISTERED');
    expect((await Event.findById(ev.id))!.maxCapacity).toBe(10);

    const equal = await testApp().patch(`/api/events/${ev.id}`).set('Authorization', org.auth).send({ maxCapacity: 6 });
    expect(equal.status).toBe(200);
  });

  it('promotes waitlisted registrants and notifies them when maxCapacity is raised', async () => {
    const org = await makeUser('faculty');
    const [a, b, c] = [await makeUser(), await makeUser(), await makeUser()];
    const ev = await makeEvent(org.id, { maxCapacity: 2, currentRegistrations: 2, waitlistEnabled: true, waitlistCount: 3 });
    await Registration.create({ eventId: ev._id, userId: c.id, status: 'waitlisted', waitlistPosition: 3, ticketCode: 'T-C' });
    await Registration.create({ eventId: ev._id, userId: a.id, status: 'waitlisted', waitlistPosition: 1, ticketCode: 'T-A' });
    await Registration.create({ eventId: ev._id, userId: b.id, status: 'waitlisted', waitlistPosition: 2, ticketCode: 'T-B' });

    const res = await testApp().patch(`/api/events/${ev.id}`).set('Authorization', org.auth).send({ maxCapacity: 4 });
    expect(res.status).toBe(200);
    expect(res.body.currentRegistrations).toBe(4);
    expect(res.body.waitlistCount).toBe(1);

    const regs = await Registration.find({ eventId: ev._id }).sort({ ticketCode: 1 });
    expect(regs.map((r) => [r.ticketCode, r.status])).toEqual([
      ['T-A', 'confirmed'],
      ['T-B', 'confirmed'],
      ['T-C', 'waitlisted'],
    ]);
    const notes = await Notification.find({ type: 'waitlist_promoted' });
    expect(notes.map((x) => String(x.userId)).sort()).toEqual([a.id, b.id].sort());
    expect(notes.every((x) => x.data?.eventId === ev.id)).toBe(true);

    const mine = await testApp().get(`/api/events/${ev.id}`).set('Authorization', a.auth);
    expect(mine.body.ticketCode).toBe('T-A');
    const waiting = await testApp().get(`/api/events/${ev.id}`).set('Authorization', c.auth);
    expect(waiting.body.ticketCode).toBeUndefined();
  });

  it('records a governance audit entry when an admin deletes an event, and none when its organizer does', async () => {
    const admin = await makeUser('admin');
    const org = await makeUser('faculty');
    const gala = await makeEvent(org.id, { title: 'Spring Gala' });
    const own = await makeEvent(org.id);
    expect((await testApp().delete(`/api/events/${own.id}`).set('Authorization', org.auth)).status).toBe(204);
    expect((await testApp().delete(`/api/events/${gala.id}`).set('Authorization', admin.auth)).status).toBe(204);

    const rows = await AuditLog.find({}).lean();
    expect(rows.map((r) => [r.action, r.category, r.targetType, r.targetId, String(r.actorId)])).toEqual([
      ['event.delete', 'governance', 'event', gala.id, admin.id],
    ]);
    expect(rows[0]!.summary).toContain('Spring Gala');
    expect(await Event.countDocuments({ _id: { $in: [gala._id, own._id] } })).toBe(0);
  });

  it('returns dates as ISO strings in the response body', async () => {
    const org = await makeUser('faculty');
    const ev = await makeEvent(org.id);
    const res = await testApp().get(`/api/events/${ev.id}`).set('Authorization', org.auth);
    expect(res.status).toBe(200);
    for (const k of ['startDate', 'endDate', 'createdAt', 'updatedAt']) {
      expect(typeof res.body[k]).toBe('string');
      expect(new Date(res.body[k]).toISOString()).toBe(res.body[k]);
    }
    expect(res.body.startDate).toBe(start.toISOString());
    expect(res.body._id).toBeUndefined();
    expect(res.body.__v).toBeUndefined();
    expect(res.body.slug).toBeUndefined();
  });
});
