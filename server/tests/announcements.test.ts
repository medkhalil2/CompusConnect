import { signAccessToken } from '../src/lib/tokens';
import { Announcement, Club, Event, Membership, User } from '../src/models';
import { testApp } from './helpers/app';
import { withDb } from './helpers/db';
import '../src/db/plugins';

jest.setTimeout(20000);
withDb();

type Role = 'student' | 'faculty' | 'admin';
let n = 0;

async function makeUser(role: Role = 'student') {
  n += 1;
  const u = await User.create({ email: `an${n}@episup.edu`, passwordHash: 'x', firstName: 'Ann', lastName: String(n), role });
  return { id: String(u._id), auth: `Bearer ${signAccessToken(u)}` };
}
type Person = Awaited<ReturnType<typeof makeUser>>;

async function makeClub(creator: Person, members: [Person, 'member' | 'officer' | 'president'][] = []) {
  n += 1;
  const club = await Club.create({
    name: `Club ${n}`, description: 'd', category: 'tech', presidentId: creator.id, presidentName: 'P', createdBy: creator.id, approvalStatus: 'approved',
  });
  for (const [p, role] of members) await Membership.create({ clubId: club._id, userId: p.id, role, status: 'active' });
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

/** Inserts directly so tests can set any author, date or pin state. */
async function seed(author: Person, over: Record<string, unknown> = {}) {
  n += 1;
  const a = await Announcement.create({
    title: `Ann ${n}`, content: 'c', type: 'global', authorId: author.id, authorName: 'A', authorRole: 'faculty', ...over,
  });
  return String(a._id);
}

const post = (auth: string, body: Record<string, unknown>) => testApp().post('/api/announcements').set('Authorization', auth).send(body);
const list = (auth: string, qs = '') => testApp().get(`/api/announcements${qs}`).set('Authorization', auth);
const base = { title: 'Hello', content: 'World' };
const hours = (h: number) => new Date(Date.now() + h * 3600_000);

describe('announcements', () => {
  it('lists pinned announcements first, then by publishAt descending', async () => {
    const fac = await makeUser('faculty');
    const stu = await makeUser();
    const old = await seed(fac, { publishAt: hours(-48) });
    const recent = await seed(fac, { publishAt: hours(-1) });
    const pinnedOld = await seed(fac, { publishAt: hours(-72), isPinned: true });
    const res = await list(stu.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.map((a: { id: string }) => a.id)).toEqual([pinnedOld, recent, old]);
    expect(res.body).toMatchObject({ total: 3, page: 1, limit: 20, totalPages: 1 });
    expect(res.body.data[0]).not.toHaveProperty('_id');
    expect(res.body.data[0]).not.toHaveProperty('__v');
  });

  it('excludes an announcement whose expireAt has passed', async () => {
    const fac = await makeUser('faculty');
    const stu = await makeUser();
    const live = await seed(fac, { expireAt: hours(5) });
    await seed(fac, { expireAt: hours(-1) });
    const res = await list(stu.auth);
    expect(res.body.data.map((a: { id: string }) => a.id)).toEqual([live]);
    expect(res.body.total).toBe(1);
    // Not even its author sees an expired row in the list.
    expect((await list(fac.auth)).body.total).toBe(1);
  });

  it('excludes an announcement whose publishAt is in the future from a non-author', async () => {
    const fac = await makeUser('faculty');
    const other = await makeUser('faculty');
    const stu = await makeUser();
    const admin = await makeUser('admin');
    const scheduled = await seed(fac, { publishAt: hours(3) });
    expect((await list(stu.auth)).body.total).toBe(0);
    expect((await list(other.auth)).body.total).toBe(0);
    expect((await list(fac.auth)).body.data.map((a: { id: string }) => a.id)).toEqual([scheduled]);
    expect((await list(admin.auth)).body.total).toBe(1);
    const get = (auth: string) => testApp().get(`/api/announcements/${scheduled}`).set('Authorization', auth);
    expect((await get(stu.auth)).status).toBe(404);
    expect((await get(fac.auth)).status).toBe(200);
  });

  it('rejects a student creating any announcement with 403', async () => {
    const stu = await makeUser();
    const club = await makeClub(await makeUser());
    const event = await makeEvent(await makeUser());
    for (const extra of [{ type: 'global' }, { type: 'academic' }, { type: 'emergency' }, { type: 'club', clubId: club }, { type: 'event', eventId: event }]) {
      expect((await post(stu.auth, { ...base, ...extra })).status).toBe(403);
    }
    expect(await Announcement.countDocuments()).toBe(0);
  });

  it('allows faculty to create a global, academic or emergency announcement', async () => {
    const fac = await makeUser('faculty');
    for (const type of ['global', 'academic', 'emergency']) {
      const res = await post(fac.auth, { ...base, type, priority: 'high' });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ type, priority: 'high', authorId: fac.id, authorRole: 'faculty', authorName: expect.stringContaining('Ann'), isPinned: false });
      expect(res.body).not.toHaveProperty('_id');
      expect(res.body).not.toHaveProperty('__v');
    }
  });

  it('rejects a club officer creating a global or emergency announcement with 403', async () => {
    const officer = await makeUser();
    const president = await makeUser();
    const club = await makeClub(president, [[officer, 'officer'], [president, 'president']]);
    for (const who of [officer, president]) {
      for (const type of ['global', 'academic', 'emergency']) {
        expect((await post(who.auth, { ...base, type })).status).toBe(403);
        // Naming their own club does not turn a campus-wide type into a club one.
        expect((await post(who.auth, { ...base, type, clubId: club })).status).toBe(403);
      }
    }
    expect(await Announcement.countDocuments()).toBe(0);
  });

  it('allows a club officer to create a club announcement for their own club and rejects another club with 403', async () => {
    const officer = await makeUser();
    const member = await makeUser();
    const president = await makeUser();
    const mine = await makeClub(president, [[officer, 'officer'], [member, 'member']]);
    const other = await makeClub(await makeUser());
    const ok = await post(officer.auth, { ...base, type: 'club', clubId: mine });
    expect(ok.status).toBe(201);
    expect(ok.body).toMatchObject({ type: 'club', clubId: mine, authorId: officer.id, authorRole: 'student' });
    expect(ok.body.clubName).toMatch(/^Club /);
    expect((await post(officer.auth, { ...base, type: 'club', clubId: other })).status).toBe(403);
    // A plain member of the club may not post for it either.
    expect((await post(member.auth, { ...base, type: 'club', clubId: mine })).status).toBe(403);
    // Missing clubId is a validation error, not a stored orphan.
    expect((await post(officer.auth, { ...base, type: 'club' })).status).toBe(400);
  });

  it('limits an event announcement to the event organizer and admins', async () => {
    const organizer = await makeUser('faculty');
    const otherFaculty = await makeUser('faculty');
    const admin = await makeUser('admin');
    const event = await makeEvent(organizer);
    expect((await post(organizer.auth, { ...base, type: 'event', eventId: event })).status).toBe(201);
    expect((await post(admin.auth, { ...base, type: 'event', eventId: event })).status).toBe(201);
    expect((await post(otherFaculty.auth, { ...base, type: 'event', eventId: event })).status).toBe(403);
  });

  it('allows the author and an admin to edit, and rejects an unrelated faculty with 403', async () => {
    const author = await makeUser('faculty');
    const other = await makeUser('faculty');
    const admin = await makeUser('admin');
    const id = (await post(author.auth, { ...base, type: 'global' })).body.id;
    const patch = (auth: string, body: Record<string, unknown>) => testApp().patch(`/api/announcements/${id}`).set('Authorization', auth).send(body);
    expect((await patch(author.auth, { title: 'By author' })).body.title).toBe('By author');
    expect((await patch(admin.auth, { title: 'By admin', isPinned: true })).body).toMatchObject({ title: 'By admin', isPinned: true });
    expect((await patch(other.auth, { title: 'Hijack' })).status).toBe(403);
    // type is immutable: an author cannot escalate a club post to emergency.
    const res = await patch(author.auth, { type: 'emergency', authorId: other.id });
    expect(res.body).toMatchObject({ type: 'global', authorId: author.id });
    const del = (auth: string) => testApp().delete(`/api/announcements/${id}`).set('Authorization', auth);
    expect((await del(other.auth)).status).toBe(403);
    expect((await del(author.auth)).status).toBe(204);
    expect(await Announcement.countDocuments()).toBe(0);
  });

  it('lets an author clear expireAt with null', async () => {
    const fac = await makeUser('faculty');
    const id = await seed(fac, { expireAt: hours(5) });
    const res = await testApp().patch(`/api/announcements/${id}`).set('Authorization', fac.auth).send({ expireAt: null });
    expect(res.status).toBe(200);
    expect(res.body).not.toHaveProperty('expireAt');
  });

  it('lists a club\'s announcements and 404s for an unknown club', async () => {
    const pres = await makeUser();
    const stu = await makeUser();
    const club = await makeClub(pres, [[pres, 'president']]);
    const mine = (await post(pres.auth, { ...base, type: 'club', clubId: club })).body.id;
    await seed(await makeUser('faculty'));
    const res = await testApp().get(`/api/clubs/${club}/announcements`).set('Authorization', stu.auth);
    expect(res.body.data.map((a: { id: string }) => a.id)).toEqual([mine]);
    expect((await testApp().get('/api/clubs/aaaaaaaaaaaaaaaaaaaaaaaa/announcements').set('Authorization', stu.auth)).status).toBe(404);
  });

  it('clamps pagination and reports the page served', async () => {
    const fac = await makeUser('faculty');
    for (let i = 0; i < 3; i++) await seed(fac);
    const res = await list(fac.auth, '?limit=2&page=99');
    expect(res.body).toMatchObject({ page: 2, limit: 2, total: 3, totalPages: 2 });
    expect(res.body.data).toHaveLength(1);
    expect((await list(fac.auth, '?limit=0')).body.limit).toBe(1);
  });

  it('returns 404 for an id that is not a valid ObjectId, and for an unknown one', async () => {
    const stu = await makeUser();
    await seed(await makeUser('faculty'));
    for (const id of ['not-an-id', 'aaaaaaaaaaaaaaaaaaaaaaaa']) {
      expect((await testApp().get(`/api/announcements/${id}`).set('Authorization', stu.auth)).status).toBe(404);
    }
  });

  it('requires authentication', async () => {
    expect((await testApp().get('/api/announcements')).status).toBe(401);
  });

  it('accepts exactly the bodies the announcement form sends, and refuses the empty clubId it used to send', async () => {
    const fac = await makeUser('faculty');
    const officer = await makeUser();
    const club = await makeClub(fac, [[officer, 'officer']]);
    const event = await makeEvent(fac);
    // The client's announcement-form spec pins these shapes: chosen fields only, ISO dates, ids only for their type.
    const form = { title: 'Library hours', content: 'Open late', priority: 'normal', isPinned: false, publishAt: new Date().toISOString() };

    const global = await post(fac.auth, { ...form, type: 'global' });
    expect(global.status).toBe(201);
    expect(global.body).not.toHaveProperty('clubId');
    expect((await post(fac.auth, { ...form, type: 'event', eventId: event })).status).toBe(201);
    expect((await post(officer.auth, { ...form, type: 'club', clubId: club })).status).toBe(201);

    const legacy = await post(fac.auth, { ...form, type: 'global', clubId: '' });
    expect(legacy.status).toBe(400);
  });
});
