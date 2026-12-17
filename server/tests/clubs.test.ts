import { signAccessToken } from '../src/lib/tokens';
import { AuditLog, Club, Membership, User } from '../src/models';
import { testApp } from './helpers/app';
import { withDb } from './helpers/db';
import '../src/db/plugins';

jest.setTimeout(30000);
withDb();

let n = 0;

interface Person {
  id: string;
  auth: string;
}

async function makeUser(role: 'student' | 'faculty' | 'admin' = 'student'): Promise<Person> {
  n += 1;
  const u = await User.create({ email: `club${n}@episup.edu`, passwordHash: 'x', firstName: 'Club', lastName: String(n), role });
  return { id: String(u._id), auth: `Bearer ${signAccessToken(u)}` };
}

async function makeClub(creator: Person, over: Record<string, unknown> = {}) {
  n += 1;
  const c = await Club.create({
    name: `Club ${n}`,
    description: 'desc',
    category: 'academic',
    presidentId: creator.id,
    presidentName: 'Pres',
    createdBy: creator.id,
    approvalStatus: 'approved',
    ...over,
  });
  return String(c._id);
}

/** An active membership, counted in `memberCount` the way the service counts it. */
async function addMember(clubId: string, userId: string, role: 'member' | 'officer' | 'president' = 'member', status: 'active' | 'pending' = 'active') {
  const m = await Membership.create({ clubId, userId, role, status });
  if (status === 'active') await Club.updateOne({ _id: clubId }, { $inc: { memberCount: 1 } });
  return String(m._id);
}

const count = async (clubId: string) => (await Club.findById(clubId).lean())!.memberCount;
const activeCount = (clubId: string) => Membership.countDocuments({ clubId, status: 'active' });
const join = (clubId: string, auth: string) => testApp().post(`/api/clubs/${clubId}/join`).set('Authorization', auth);
const leave = (clubId: string, auth: string) => testApp().delete(`/api/clubs/${clubId}/join`).set('Authorization', auth);

const body = { name: 'Chess Club', description: 'We play chess', category: 'social' };

describe('clubs', () => {
  it('creates a club with approvalStatus "pending" for a student and "approved" for an admin', async () => {
    const student = await makeUser();
    const admin = await makeUser('admin');
    const a = await testApp().post('/api/clubs').set('Authorization', student.auth).send(body);
    expect(a.status).toBe(201);
    expect(a.body).toMatchObject({ name: 'Chess Club', approvalStatus: 'pending', presidentId: student.id, memberCount: 0 });
    const b = await testApp().post('/api/clubs').set('Authorization', admin.auth).send({ ...body, name: 'Admin Club' });
    expect(b.status).toBe(201);
    expect(b.body.approvalStatus).toBe('approved');
    expect(b.body.memberCount).toBe(await activeCount(b.body.id));
    for (const r of [a, b]) {
      expect(r.body).not.toHaveProperty('_id');
      expect(r.body).not.toHaveProperty('__v');
      expect(r.body).not.toHaveProperty('slug');
    }
  });

  it('ignores approvalStatus and memberCount supplied in the create body', async () => {
    const student = await makeUser();
    const res = await testApp()
      .post('/api/clubs')
      .set('Authorization', student.auth)
      .send({ ...body, approvalStatus: 'approved', memberCount: 99 });
    expect(res.body).toMatchObject({ approvalStatus: 'pending', memberCount: 0 });
  });

  it('hides pending clubs from the list for everyone except their creator and admins', async () => {
    const creator = await makeUser();
    const other = await makeUser();
    const admin = await makeUser('admin');
    const pending = await makeClub(creator, { approvalStatus: 'pending' });
    const approved = await makeClub(creator);
    const ids = async (p: Person) =>
      ((await testApp().get('/api/clubs').set('Authorization', p.auth)).body.data as { id: string }[]).map((c) => c.id);
    expect(await ids(other)).toEqual([approved]);
    expect(await ids(creator)).toEqual(expect.arrayContaining([approved, pending]));
    expect(await ids(admin)).toEqual(expect.arrayContaining([approved, pending]));
    expect((await testApp().get(`/api/clubs/${pending}`).set('Authorization', other.auth)).status).toBe(404);
    expect((await testApp().get(`/api/clubs/${pending}`).set('Authorization', admin.auth)).status).toBe(200);
  });

  it('shows a pending club to its creator with its approvalStatus', async () => {
    const creator = await makeUser();
    const id = await makeClub(creator, { approvalStatus: 'pending' });
    const res = await testApp().get(`/api/clubs/${id}`).set('Authorization', creator.auth);
    expect(res.status).toBe(200);
    expect(res.body.approvalStatus).toBe('pending');
  });

  it('joins a public club with requiresApproval false, producing an active membership immediately', async () => {
    const owner = await makeUser();
    const u = await makeUser();
    const club = await makeClub(owner);
    const res = await join(club, u.auth);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ clubId: club, userId: u.id, role: 'member', status: 'active' });
    expect(await count(club)).toBe(1);
  });

  it('joins a club with requiresApproval true, producing a pending membership that does not raise memberCount', async () => {
    const owner = await makeUser();
    const u = await makeUser();
    const club = await makeClub(owner, { requiresApproval: true });
    const res = await join(club, u.auth);
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
    expect(await count(club)).toBe(0);
  });

  it('returns 409 ALREADY_MEMBER on a second join', async () => {
    const owner = await makeUser();
    const u = await makeUser();
    const club = await makeClub(owner);
    await join(club, u.auth);
    const again = await join(club, u.auth);
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('ALREADY_MEMBER');
    expect(await count(club)).toBe(1);
  });

  it('does not let a user join a club that is not approved', async () => {
    const owner = await makeUser();
    const u = await makeUser();
    const club = await makeClub(owner, { approvalStatus: 'pending' });
    expect((await join(club, u.auth)).status).toBe(404);
    expect(await Membership.countDocuments({ clubId: club })).toBe(0);
  });

  it('allows a president to approve a pending member and raises memberCount by exactly one', async () => {
    const pres = await makeUser();
    const u = await makeUser();
    const club = await makeClub(pres, { requiresApproval: true });
    await addMember(club, pres.id, 'president');
    const m = (await join(club, u.auth)).body.id as string;
    const pending = await testApp().get(`/api/clubs/${club}/members/pending`).set('Authorization', pres.auth);
    expect(pending.body.map((x: { id: string }) => x.id)).toEqual([m]);
    const res = await testApp().patch(`/api/clubs/${club}/members/${m}`).set('Authorization', pres.auth).send({ status: 'active' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('active');
    expect(await count(club)).toBe(2);
    // A second approval of the same row is a conflict and must not count it again.
    const again = await testApp().patch(`/api/clubs/${club}/members/${m}`).set('Authorization', pres.auth).send({ status: 'active' });
    expect(again.status).toBe(409);
    expect(await count(club)).toBe(await activeCount(club));
  });

  it('allows a president to reject a pending member without raising memberCount', async () => {
    const pres = await makeUser();
    const u = await makeUser();
    const club = await makeClub(pres, { requiresApproval: true });
    await addMember(club, pres.id, 'president');
    const m = (await join(club, u.auth)).body.id as string;
    const res = await testApp().patch(`/api/clubs/${club}/members/${m}`).set('Authorization', pres.auth).send({ status: 'rejected' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('rejected');
    expect(await count(club)).toBe(1);
  });

  it('rejects member approval by a plain member with 403', async () => {
    const pres = await makeUser();
    const plain = await makeUser();
    const u = await makeUser();
    const club = await makeClub(pres, { requiresApproval: true });
    await addMember(club, pres.id, 'president');
    await addMember(club, plain.id, 'member');
    const m = (await join(club, u.auth)).body.id as string;
    const res = await testApp().patch(`/api/clubs/${club}/members/${m}`).set('Authorization', plain.auth).send({ status: 'active' });
    expect(res.status).toBe(403);
    expect((await Membership.findById(m))!.status).toBe('pending');
    const list = await testApp().get(`/api/clubs/${club}/members/pending`).set('Authorization', plain.auth);
    expect(list.status).toBe(403);
  });

  it('does not let a president approve a membership belonging to another club', async () => {
    const pres = await makeUser();
    const otherPres = await makeUser();
    const u = await makeUser();
    const mine = await makeClub(pres);
    const theirs = await makeClub(otherPres, { requiresApproval: true });
    await addMember(mine, pres.id, 'president');
    await addMember(theirs, otherPres.id, 'president');
    const m = (await join(theirs, u.auth)).body.id as string;
    const res = await testApp().patch(`/api/clubs/${mine}/members/${m}`).set('Authorization', pres.auth).send({ status: 'active' });
    expect(res.status).toBe(404);
    expect((await Membership.findById(m))!.status).toBe('pending');
  });

  it('leaves a club, lowering memberCount and removing the membership', async () => {
    const owner = await makeUser();
    const u = await makeUser();
    const club = await makeClub(owner);
    await join(club, u.auth);
    const res = await leave(club, u.auth);
    expect(res.status).toBe(204);
    expect(await count(club)).toBe(0);
    expect(await Membership.countDocuments({ clubId: club, userId: u.id })).toBe(0);
  });

  it('leaving a pending membership removes it without lowering memberCount', async () => {
    const owner = await makeUser();
    const u = await makeUser();
    const club = await makeClub(owner, { requiresApproval: true });
    await addMember(club, owner.id, 'president');
    await join(club, u.auth);
    expect((await leave(club, u.auth)).status).toBe(204);
    expect(await count(club)).toBe(1);
  });

  it('returns 409 SOLE_PRESIDENT when the only president tries to leave', async () => {
    const pres = await makeUser();
    const club = await makeClub(pres);
    await addMember(club, pres.id, 'president');
    const res = await leave(club, pres.auth);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('SOLE_PRESIDENT');
    expect(await count(club)).toBe(1);
    expect(await Membership.countDocuments({ clubId: club, userId: pres.id })).toBe(1);
  });

  it('never leaves a club without a president when two presidents leave concurrently', async () => {
    const a = await makeUser();
    const b = await makeUser();
    const club = await makeClub(a);
    await addMember(club, a.id, 'president');
    await addMember(club, b.id, 'president');
    const results = await Promise.all([leave(club, a.auth), leave(club, b.auth)]);
    expect(results.filter((r) => r.status === 204).length).toBeLessThanOrEqual(1);
    expect(await Membership.countDocuments({ clubId: club, role: 'president', status: 'active' })).toBeGreaterThanOrEqual(1);
    expect(await count(club)).toBe(await activeCount(club));
  });

  it('embeds isJoined true for a member and false for a non-member', async () => {
    const owner = await makeUser();
    const member = await makeUser();
    const outsider = await makeUser();
    const club = await makeClub(owner);
    await addMember(club, member.id, 'officer');
    const asMember = await testApp().get(`/api/clubs/${club}`).set('Authorization', member.auth);
    expect(asMember.body).toMatchObject({ isJoined: true, myRole: 'officer' });
    const asOutsider = await testApp().get(`/api/clubs/${club}`).set('Authorization', outsider.auth);
    expect(asOutsider.body.isJoined).toBe(false);
    expect(asOutsider.body.myRole).toBeUndefined();
    const list = await testApp().get('/api/clubs').set('Authorization', member.auth);
    expect(list.body.data[0]).toMatchObject({ id: club, isJoined: true });
    const mine = await testApp().get('/api/me/clubs').set('Authorization', member.auth);
    expect(mine.body.map((c: { id: string }) => c.id)).toEqual([club]);
  });

  it('returns 404 for an id that is not a valid ObjectId', async () => {
    const u = await makeUser();
    expect((await testApp().get('/api/clubs/not-an-id').set('Authorization', u.auth)).status).toBe(404);
    expect((await join('not-an-id', u.auth)).status).toBe(404);
    expect((await testApp().get('/api/clubs/507f1f77bcf86cd799439011').set('Authorization', u.auth)).status).toBe(404);
  });

  it('lets only the president or an admin edit or delete a club', async () => {
    const pres = await makeUser();
    const plain = await makeUser();
    const club = await makeClub(pres);
    await addMember(club, pres.id, 'president');
    await addMember(club, plain.id, 'member');
    const denied = await testApp().patch(`/api/clubs/${club}`).set('Authorization', plain.auth).send({ description: 'hacked' });
    expect(denied.status).toBe(403);
    const ok = await testApp().patch(`/api/clubs/${club}`).set('Authorization', pres.auth).send({ description: 'new', memberCount: 50 });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ description: 'new', memberCount: 2 });
    expect((await testApp().delete(`/api/clubs/${club}`).set('Authorization', plain.auth)).status).toBe(403);
    expect((await testApp().delete(`/api/clubs/${club}`).set('Authorization', pres.auth)).status).toBe(204);
    expect(await Membership.countDocuments({ clubId: club })).toBe(0);
    expect(await Club.countDocuments({ _id: club })).toBe(0);
  });

  it('returns a rejected club to pending when its creator edits and resubmits it', async () => {
    const creator = await makeUser();
    const club = await makeClub(creator, { approvalStatus: 'rejected', rejectionReason: 'vague' });
    const res = await testApp().patch(`/api/clubs/${club}`).set('Authorization', creator.auth).send({ description: 'clearer' });
    expect(res.status).toBe(200);
    expect(res.body.approvalStatus).toBe('pending');
    expect(res.body.rejectionReason).toBeUndefined();
  });

  it('keeps memberCount equal to the active membership count after 10 concurrent joins', async () => {
    const owner = await makeUser();
    const club = await makeClub(owner);
    const users = await Promise.all(Array.from({ length: 10 }, () => makeUser()));
    // Each user fires twice, so the duplicate-join path races the first join as well.
    const results = await Promise.all(users.flatMap((u) => [join(club, u.auth), join(club, u.auth)]));
    expect(results.filter((r) => r.status === 201)).toHaveLength(10);
    expect(results.filter((r) => r.status === 409 && r.body.code === 'ALREADY_MEMBER')).toHaveLength(10);
    expect(await activeCount(club)).toBe(10);
    expect(await count(club)).toBe(10);
  });

  it("carries the viewer's membership status in every status, so a pending request survives a reload", async () => {
    const pres = await makeUser();
    const applicant = await makeUser();
    const declined = await makeUser();
    const member = await makeUser();
    const outsider = await makeUser();
    const club = await makeClub(pres, { requiresApproval: true });
    await addMember(club, pres.id, 'president');
    await addMember(club, member.id, 'member');
    await addMember(club, applicant.id, 'member', 'pending');
    await Membership.create({ clubId: club, userId: declined.id, role: 'member', status: 'rejected' });

    const view = async (p: Person) => (await testApp().get(`/api/clubs/${club}`).set('Authorization', p.auth)).body;
    expect(await view(applicant)).toMatchObject({ isJoined: false, myMembershipStatus: 'pending' });
    expect((await view(applicant)).myRole).toBeUndefined();
    expect(await view(declined)).toMatchObject({ isJoined: false, myMembershipStatus: 'rejected' });
    expect(await view(member)).toMatchObject({ isJoined: true, myRole: 'member', myMembershipStatus: 'active' });
    expect(await view(outsider)).toMatchObject({ isJoined: false });
    expect((await view(outsider)).myMembershipStatus).toBeUndefined();

    const listed = await testApp().get('/api/clubs').set('Authorization', applicant.auth);
    expect(listed.body.data.find((c: { id: string }) => c.id === club)).toMatchObject({ myMembershipStatus: 'pending' });
  });

  it('names the creator, so the client can apply the creator edit rule', async () => {
    const creator = await makeUser();
    const res = await testApp().post('/api/clubs').set('Authorization', creator.auth).send(body);
    expect(res.body.createdBy).toBe(creator.id);
    const read = await testApp().get(`/api/clubs/${res.body.id}`).set('Authorization', creator.auth);
    expect(read.body).toMatchObject({ createdBy: creator.id, approvalStatus: 'pending' });
  });

  it("lists pending and active members with the member's name and no other user field", async () => {
    const pres = await makeUser();
    const applicant = await makeUser();
    const club = await makeClub(pres, { requiresApproval: true });
    await addMember(club, pres.id, 'president');
    const m = (await join(club, applicant.auth)).body.id as string;
    const row = (await User.findById(applicant.id).lean())!;
    const applicantName = `${row.firstName} ${row.lastName}`;

    const pending = await testApp().get(`/api/clubs/${club}/members/pending`).set('Authorization', pres.auth);
    expect(pending.status).toBe(200);
    expect(pending.body).toEqual([
      { id: m, clubId: club, userId: applicant.id, role: 'member', status: 'pending', joinedAt: expect.any(String), userName: applicantName },
    ]);

    const active = await testApp().get(`/api/clubs/${club}/members`).set('Authorization', pres.auth);
    expect(active.body).toHaveLength(1);
    expect(active.body[0]).toMatchObject({ userId: pres.id, role: 'president', userName: expect.stringMatching(/^Club \d+$/) });
    expect(Object.keys(active.body[0]).sort()).toEqual(['clubId', 'id', 'joinedAt', 'role', 'status', 'userId', 'userName']);
  });

  it('explains SOLE_PRESIDENT without sending the user to a presidency transfer that does not exist', async () => {
    const pres = await makeUser();
    const club = await makeClub(pres);
    await addMember(club, pres.id, 'president');
    const res = await leave(club, pres.auth);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('SOLE_PRESIDENT');
    expect(res.body.message).not.toMatch(/transfer|make another member|presidency/i);
    expect(res.body.message).toMatch(/only president/i);
  });

  it('records an admin deleting a club in the audit log, and a president deleting their own club not at all', async () => {
    const admin = await makeUser('admin');
    const pres = await makeUser();
    const byAdmin = await makeClub(pres, { name: 'Audited Club' });
    const byPresident = await makeClub(pres);
    await addMember(byPresident, pres.id, 'president');

    expect((await testApp().delete(`/api/clubs/${byAdmin}`).set('Authorization', admin.auth)).status).toBe(204);
    expect((await testApp().delete(`/api/clubs/${byPresident}`).set('Authorization', pres.auth)).status).toBe(204);

    const rows = await AuditLog.find().lean();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      actorId: expect.anything(),
      action: 'club.delete',
      targetType: 'club',
      targetId: byAdmin,
      category: 'governance',
    });
    expect(String(rows[0]!.actorId)).toBe(admin.id);
    expect(rows[0]!.summary).toContain('Audited Club');
  });
});
