import { Writable } from 'node:stream';
import { signAccessToken } from '../src/lib/tokens';
import { exportUsersCsv } from '../src/modules/admin/admin.service';
import { Announcement, AuditLog, Club, Event, Membership, Notification, Registration, User } from '../src/models';
import { testApp } from './helpers/app';
import { withDb } from './helpers/db';
import '../src/db/plugins';

jest.setTimeout(20000);
withDb();

type Role = 'student' | 'faculty' | 'admin';
let n = 0;

async function makeUser(role: Role = 'student', extra: Record<string, unknown> = {}) {
  n += 1;
  const u = await User.create({ email: `ad${n}@episup.edu`, passwordHash: 'secret-hash-value', firstName: 'Ada', lastName: String(n), role, ...extra });
  return { id: String(u._id), auth: `Bearer ${signAccessToken(u)}` };
}
type Person = Awaited<ReturnType<typeof makeUser>>;

async function makeClub(creator: Person, over: Record<string, unknown> = {}) {
  n += 1;
  const c = await Club.create({
    name: `Club ${n}`, description: 'd', category: 'tech', presidentId: creator.id, presidentName: 'P', createdBy: creator.id,
    approvalStatus: 'pending', memberCount: 0, slug: `club-${n}`, ...over,
  });
  return String(c._id);
}

async function makeEvent(organizer: Person, over: Record<string, unknown> = {}) {
  n += 1;
  const e = await Event.create({
    title: `Event ${n}`, description: 'd', category: 'academic', status: 'published', startDate: new Date(Date.now() + 86400_000),
    endDate: new Date(Date.now() + 90000_000), location: 'Hall', organizerId: organizer.id, organizerName: 'O', slug: `evt-${n}`, ...over,
  });
  return String(e._id);
}

const get = (auth: string, path: string) => testApp().get(path).set('Authorization', auth);
const patch = (auth: string, path: string, body: Record<string, unknown>) => testApp().patch(path).set('Authorization', auth).send(body);
const decide = (auth: string, clubId: string, body: Record<string, unknown>) => patch(auth, `/api/admin/clubs/${clubId}/approval`, body);
const setRole = (auth: string, userId: string, role: string) => patch(auth, `/api/admin/users/${userId}/role`, { role });

describe('admin', () => {
  it('returns 403 for every /api/admin route when the caller is not an admin', async () => {
    const stu = await makeUser();
    const fac = await makeUser('faculty');
    const id = stu.id;
    const routes: ['get' | 'patch' | 'post', string, Record<string, unknown>?][] = [
      ['get', '/api/admin/stats'],
      ['get', '/api/admin/clubs/pending'],
      ['patch', `/api/admin/clubs/${id}/approval`, { status: 'approved' }],
      ['get', '/api/admin/audit'],
      ['get', '/api/admin/users'],
      ['patch', `/api/admin/users/${id}/role`, { role: 'admin' }],
      ['post', '/api/admin/broadcast', { title: 't', content: 'c', type: 'global' }],
      ['get', '/api/admin/export/users.csv'],
      ['get', '/api/admin/export/events.csv'],
    ];
    for (const caller of [stu, fac]) {
      for (const [method, path, body] of routes) {
        const res = await testApp()[method](path).set('Authorization', caller.auth).send(body);
        expect([method, path, res.status]).toEqual([method, path, 403]);
        expect(res.body.code).toBe('FORBIDDEN');
      }
    }
    // Unauthenticated is 401, and nothing was changed by the forbidden role grant.
    expect((await testApp().get('/api/admin/stats')).status).toBe(401);
    expect((await User.findById(id).lean())!.role).toBe('student');
  });

  it('returns real counts from the collections, not literals', async () => {
    const admin = await makeUser('admin');
    const stu = await makeUser();
    await makeUser();
    const ev1 = await makeEvent(stu);
    await makeEvent(stu, { startDate: new Date(Date.now() - 86400_000), endDate: new Date(Date.now() - 80000_000) });
    await makeEvent(stu, { status: 'draft' });
    await makeClub(stu);
    await makeClub(stu, { approvalStatus: 'approved' });
    await Announcement.create({ title: 'a', content: 'c', type: 'global', authorId: admin.id, authorName: 'A', authorRole: 'admin' });
    await Registration.create({ eventId: ev1, userId: stu.id, status: 'confirmed', ticketCode: 'T1' });
    await Registration.create({ eventId: ev1, userId: admin.id, status: 'cancelled', ticketCode: 'T2' });

    const res = await get(admin.auth, '/api/admin/stats');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      totalUsers: 3, totalEvents: 3, upcomingEvents: 1, totalClubs: 2, pendingClubs: 1, totalAnnouncements: 1, totalRegistrations: 1,
    });

    await makeUser();
    expect((await get(admin.auth, '/api/admin/stats')).body.totalUsers).toBe(4);
  });

  it('lists pending clubs and approves one, creating a president membership for its creator', async () => {
    const admin = await makeUser('admin');
    const creator = await makeUser();
    const pending = await makeClub(creator);
    await makeClub(creator, { approvalStatus: 'approved' });

    const list = await get(admin.auth, '/api/admin/clubs/pending');
    expect(list.status).toBe(200);
    expect(list.body.data.map((c: { id: string }) => c.id)).toEqual([pending]);
    expect(list.body).toMatchObject({ total: 1, page: 1, totalPages: 1 });
    expect(list.body.data[0]).not.toHaveProperty('slug');
    expect(list.body.data[0]).not.toHaveProperty('_id');
    expect(list.body.data[0]).not.toHaveProperty('__v');

    const res = await decide(admin.auth, pending, { status: 'approved' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: pending, approvalStatus: 'approved', memberCount: 1 });
    expect(res.body).not.toHaveProperty('slug');
    const m = await Membership.findOne({ clubId: pending, userId: creator.id }).lean();
    expect(m).toMatchObject({ role: 'president', status: 'active' });
    expect((await Club.findById(pending).lean())!.memberCount).toBe(1);
    expect((await get(admin.auth, '/api/admin/clubs/pending')).body.data).toEqual([]);

    // Deciding twice does not mint a second seat.
    const again = await decide(admin.auth, pending, { status: 'approved' });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('NOT_PENDING');
    expect((await Club.findById(pending).lean())!.memberCount).toBe(1);
    expect(await Membership.countDocuments({ clubId: pending })).toBe(1);
  });

  it('approves a club once under concurrent approvals', async () => {
    const admin = await makeUser('admin');
    const creator = await makeUser();
    const pending = await makeClub(creator);
    const results = await Promise.all([1, 2, 3, 4].map(() => decide(admin.auth, pending, { status: 'approved' })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
    expect((await Club.findById(pending).lean())!.memberCount).toBe(1);
    expect(await Membership.countDocuments({ clubId: pending })).toBe(1);
  });

  it('leaves no president membership behind when the club is deleted while its approval is in flight', async () => {
    const admin = await makeUser('admin');
    const creator = await makeUser();
    const pending = await makeClub(creator);
    // The creator's deleteClub passed its checks while the club was pending; its writes land after the admin's
    // claim and before the president row is inserted.
    const create = Membership.create.bind(Membership) as (doc: object) => Promise<unknown>;
    const spy = jest.spyOn(Membership, 'create').mockImplementationOnce((async (doc: object) => {
      await Club.deleteOne({ _id: pending });
      await Membership.deleteMany({ clubId: pending });
      return create(doc);
    }) as never);
    try {
      const res = await decide(admin.auth, pending, { status: 'approved' });
      expect(res.status).toBe(404);
    } finally {
      spy.mockRestore();
    }

    expect(await Membership.countDocuments({ clubId: pending })).toBe(0);
    expect(await Notification.countDocuments({ userId: creator.id })).toBe(0);
    expect(await AuditLog.countDocuments()).toBe(0);
    // The creator is not left "the only president of" a club that no longer exists.
    expect((await testApp().delete('/api/auth/account').set('Authorization', creator.auth)).status).toBe(204);
  });

  it('rejects a club with a reason, notifies the creator, and allows resubmission back to pending', async () => {
    const admin = await makeUser('admin');
    const creator = await makeUser();
    const club = await makeClub(creator);

    const noReason = await decide(admin.auth, club, { status: 'rejected' });
    expect(noReason.status).toBe(400);
    expect((await Club.findById(club).lean())!.approvalStatus).toBe('pending');

    const res = await decide(admin.auth, club, { status: 'rejected', reason: 'Needs a faculty sponsor' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ approvalStatus: 'rejected', rejectionReason: 'Needs a faculty sponsor', memberCount: 0 });
    expect(await Membership.countDocuments({ clubId: club })).toBe(0);
    const notes = await Notification.find({ userId: creator.id }).lean();
    expect(notes).toHaveLength(1);
    expect(notes[0]!.message).toContain('Needs a faculty sponsor');

    // Not terminal: the creator edits and the club returns to pending.
    const edit = await patch(creator.auth, `/api/clubs/${club}`, { description: 'Now with a sponsor' });
    expect(edit.status).toBe(200);
    expect(edit.body.approvalStatus).toBe('pending');
    expect((await get(admin.auth, '/api/admin/clubs/pending')).body.data.map((c: { id: string }) => c.id)).toEqual([club]);
    expect((await decide(admin.auth, club, { status: 'approved' })).status).toBe(200);
    expect((await Club.findById(club).lean())!.rejectionReason).toBeUndefined();
  });

  it('answers 404 for an unknown or malformed club id', async () => {
    const admin = await makeUser('admin');
    expect((await decide(admin.auth, '64b000000000000000000000', { status: 'approved' })).status).toBe(404);
    expect((await decide(admin.auth, 'nope', { status: 'approved' })).status).toBe(404);
  });

  it('writes an auditlogs entry for an approval, a rejection, a role grant, a role revocation and a broadcast', async () => {
    const admin = await makeUser('admin');
    const creator = await makeUser();
    const target = await makeUser();
    const a = await makeClub(creator);
    const b = await makeClub(creator);

    await decide(admin.auth, a, { status: 'approved' });
    await decide(admin.auth, b, { status: 'rejected', reason: 'No' });
    await setRole(admin.auth, target.id, 'faculty');
    await setRole(admin.auth, target.id, 'student');
    const bc = await testApp().post('/api/admin/broadcast').set('Authorization', admin.auth).send({ title: 'Hi', content: 'All', type: 'global' });
    expect(bc.status).toBe(201);

    const rows = await AuditLog.find({}).sort({ createdAt: 1, _id: 1 }).lean();
    expect(rows.map((r) => [r.action, r.category, r.targetType, r.targetId])).toEqual([
      ['club.approve', 'governance', 'club', a],
      ['club.reject', 'governance', 'club', b],
      ['user.role.grant', 'iam', 'user', target.id],
      ['user.role.revoke', 'iam', 'user', target.id],
      ['announcement.broadcast', 'broadcast', 'announcement', bc.body.id],
    ]);
    const actor = (await User.findById(admin.id).lean())!;
    for (const r of rows) {
      expect(String(r.actorId)).toBe(admin.id);
      expect(r.actorName).toBe(`${actor.firstName} ${actor.lastName}`);
    }

    const log = await get(admin.auth, '/api/admin/audit');
    expect(log.status).toBe(200);
    expect(log.body.total).toBe(5);
    expect(log.body.data[0].action).toBe('announcement.broadcast'); // newest first
    expect(log.body.data[0]).not.toHaveProperty('_id');
    expect((await get(admin.auth, '/api/admin/audit?category=iam')).body.total).toBe(2);

    // A failed request is not audited.
    await decide(admin.auth, a, { status: 'approved' });
    expect(await AuditLog.countDocuments()).toBe(5);
  });

  it('broadcasts a global announcement and notifies every user', async () => {
    const admin = await makeUser('admin');
    const s1 = await makeUser();
    const s2 = await makeUser('faculty');

    const res = await testApp().post('/api/admin/broadcast').set('Authorization', admin.auth).send({ title: 'Closed', content: 'Campus is closed', type: 'emergency' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ title: 'Closed', type: 'emergency', authorId: admin.id });
    expect(await Announcement.countDocuments({ type: 'emergency' })).toBe(1);
    for (const u of [admin, s1, s2]) {
      expect(await Notification.countDocuments({ userId: u.id, type: 'announcement_published' })).toBe(1);
    }

    const bad = await testApp().post('/api/admin/broadcast').set('Authorization', admin.auth).send({ title: 'x', content: 'y', type: 'club' });
    expect(bad.status).toBe(400);
  });

  it('grants and revokes the faculty and admin platform roles', async () => {
    const admin = await makeUser('admin');
    const target = await makeUser();

    let res = await setRole(admin.auth, target.id, 'faculty');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: target.id, role: 'faculty' });
    expect(res.body).not.toHaveProperty('passwordHash');
    expect(res.body).not.toHaveProperty('preferences');

    // The role comes from the row, so the grant works on the very next request with the old token.
    expect((await testApp().post('/api/announcements').set('Authorization', target.auth).send({ title: 't', content: 'c', type: 'academic' })).status).toBe(201);

    res = await setRole(admin.auth, target.id, 'admin');
    expect(res.status).toBe(200);
    expect((await get(target.auth, '/api/admin/stats')).status).toBe(200);

    res = await setRole(admin.auth, target.id, 'student');
    expect(res.status).toBe(200);
    expect((await get(target.auth, '/api/admin/stats')).status).toBe(403);
    expect((await User.findById(target.id).lean())!.role).toBe('student');

    expect((await setRole(admin.auth, target.id, 'club_admin')).status).toBe(400);
    expect((await setRole(admin.auth, '64b000000000000000000000', 'faculty')).status).toBe(404);
    expect((await User.findById(target.id).lean())!.role).toBe('student');
  });

  it('refuses to revoke the last remaining admin with 409 LAST_ADMIN', async () => {
    const admin = await makeUser('admin');
    const res = await setRole(admin.auth, admin.id, 'student');
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('LAST_ADMIN');
    expect((await User.findById(admin.id).lean())!.role).toBe('admin');
    expect(await AuditLog.countDocuments()).toBe(0);

    // With a second admin, one may step down.
    const other = await makeUser('admin');
    expect((await setRole(admin.auth, other.id, 'faculty')).status).toBe(200);
    expect((await setRole(admin.auth, admin.id, 'student')).status).toBe(409);
  });

  it('refuses a sole admin without ever writing the row', async () => {
    const admin = await makeUser('admin');
    const spy = jest.spyOn(User, 'findOneAndUpdate');
    try {
      const res = await setRole(admin.auth, admin.id, 'student');
      expect(res.body.code).toBe('LAST_ADMIN');
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
    expect((await User.findById(admin.id).lean())!.role).toBe('admin');
  });

  it('still answers 2xx when the audit write fails, and the change stands', async () => {
    const admin = await makeUser('admin');
    const target = await makeUser();
    const create = jest.spyOn(AuditLog, 'create').mockRejectedValue(new Error('db down'));
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const res = await setRole(admin.auth, target.id, 'faculty');
      expect(res.status).toBe(200);
    } finally {
      create.mockRestore();
      log.mockRestore();
    }
    expect((await User.findById(target.id).lean())!.role).toBe('faculty');
  });

  it('finishes an export whose client disconnects instead of waiting for a drain that never comes', async () => {
    await makeUser();
    // The first write destroys the stream and never acknowledges, as a dropped connection does.
    const out = new Writable({ highWaterMark: 1, write() { this.destroy(); } });
    await expect(exportUsersCsv(out)).resolves.toBeUndefined();
  });

  it('never leaves zero admins when two admins revoke each other concurrently', async () => {
    for (let i = 0; i < 10; i++) {
      const a = await makeUser('admin');
      const b = await makeUser('admin');
      const results = await Promise.all([setRole(a.auth, b.id, 'student'), setRole(b.auth, a.id, 'student')]);
      for (const r of results) expect([200, 409, 403]).toContain(r.status); // 403: the other revocation landed first
      expect(await User.countDocuments({ role: 'admin' })).toBeGreaterThanOrEqual(1);
      await User.deleteMany({});
    }
  });

  it('streams users.csv with a header row and one row per user, and no passwordHash column', async () => {
    const admin = await makeUser('admin');
    await makeUser();
    await makeUser('faculty');

    const res = await get(admin.auth, '/api/admin/export/users.csv');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^text\/csv/);
    expect(res.headers['content-disposition']).toContain('users.csv');
    const lines = res.text.split('\r\n').filter(Boolean);
    expect(lines[0]).toBe('id,email,firstName,lastName,role,createdAt');
    expect(lines).toHaveLength(4);
    expect(res.text).not.toMatch(/passwordHash|secret-hash-value/i);
    expect(lines.some((l) => l.includes(admin.id) && l.includes(',admin,'))).toBe(true);
  });

  it('escapes a comma and a quote inside a CSV field', async () => {
    const admin = await makeUser('admin');
    await makeUser('student', { firstName: 'Doe, John', lastName: 'The "Great"\nOne' });
    const evOrganizer = await makeUser();
    await makeEvent(evOrganizer, { title: 'Intro, "Mongo"', location: '=cmd|calc' });

    const users = (await get(admin.auth, '/api/admin/export/users.csv')).text;
    expect(users).toContain('"Doe, John","The ""Great""\nOne"');

    const events = await get(admin.auth, '/api/admin/export/events.csv');
    expect(events.status).toBe(200);
    expect(events.headers['content-type']).toMatch(/^text\/csv/);
    expect(events.text.split('\r\n')[0]).toBe('id,title,category,status,startDate,endDate,location,organizerName,clubName,currentRegistrations,maxCapacity');
    expect(events.text).toContain('"Intro, ""Mongo"""');
    // A cell starting with a formula character is neutralised so a spreadsheet will not execute it.
    expect(events.text).toContain(",'=cmd|calc,");
  });

  it('lists users page by page without leaking hashes or preferences', async () => {
    const admin = await makeUser('admin');
    for (let i = 0; i < 3; i++) await makeUser();
    const res = await get(admin.auth, '/api/admin/users?limit=2&page=99');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 4, page: 2, limit: 2, totalPages: 2 });
    expect(res.body.data).toHaveLength(2);
    for (const u of res.body.data) {
      expect(Object.keys(u).sort()).toEqual(['createdAt', 'email', 'firstName', 'id', 'lastName', 'role', 'updatedAt']);
    }
  });
});
