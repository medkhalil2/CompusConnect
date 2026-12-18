import bcrypt from 'bcryptjs';
import express from 'express';
import request from 'supertest';
import mongoose, { Types } from 'mongoose';
import { requireAuth } from '../src/middleware/auth';
import { errorHandler } from '../src/middleware/error-handler';
import { sha256, signAccessToken } from '../src/lib/tokens';
import { AuditLog, Club, Event, Membership, Registration, RefreshToken, User } from '../src/models';
import { BCRYPT_COST } from '../src/lib/password';
import { loginLimiterStore, passwordLimiterStore } from '../src/modules/auth/auth.routes';
import { testApp } from './helpers/app';
import { withDb } from './helpers/db';

jest.setTimeout(20000);
withDb();

const PASSWORD = 'Sup3rSecret!pw';
const SEVEN_DAYS = 7 * 24 * 60 * 60;

// A single cost-12 hash shared by every directly-created user keeps the suite fast.
let sharedHash: string;
beforeAll(async () => {
  sharedHash = await bcrypt.hash(PASSWORD, BCRYPT_COST);
});
beforeEach(async () => {
  await loginLimiterStore.resetAll();
  await passwordLimiterStore.resetAll();
});

function setCookies(res: { headers: Record<string, unknown> }): string[] {
  const raw = res.headers['set-cookie'];
  return Array.isArray(raw) ? (raw as string[]) : raw ? [String(raw)] : [];
}
function refreshCookie(res: { headers: Record<string, unknown> }): string {
  const c = setCookies(res).find((s) => s.startsWith('refreshToken='));
  if (!c) throw new Error('no refreshToken cookie');
  return c;
}
function cookieValue(setCookie: string): string {
  return setCookie.split(';')[0]!.slice('refreshToken='.length);
}

const body = (over: Record<string, unknown> = {}) => ({
  email: 'new.user@episup.edu',
  password: PASSWORD,
  firstName: 'New',
  lastName: 'User',
  ...over,
});

async function makeUser(over: Record<string, unknown> = {}) {
  return User.create({
    email: 'someone@episup.edu',
    passwordHash: sharedHash,
    firstName: 'Some',
    lastName: 'One',
    role: 'student',
    ...over,
  });
}

async function makeClub(name: string, president: Types.ObjectId) {
  const club = await Club.create({
    name,
    description: 'd',
    category: 'tech',
    presidentId: president,
    presidentName: 'P',
    createdBy: president,
    approvalStatus: 'approved',
  });
  await Membership.create({ clubId: club._id, userId: president, role: 'president', status: 'active' });
  return club;
}

async function login(email: string, extra: Record<string, unknown> = {}) {
  const agent = testApp();
  const res = await agent.post('/api/auth/login').send({ email, password: PASSWORD, ...extra });
  return { agent, res, cookie: res.status === 200 ? refreshCookie(res) : '' };
}

describe('auth', () => {
  it('registers a user, returns 201, sets an httpOnly refresh cookie, and returns an access token in the body', async () => {
    const res = await testApp().post('/api/auth/register').send(body());
    expect(res.status).toBe(201);
    expect(typeof res.body.accessToken).toBe('string');
    expect(res.body.expiresIn).toBe(900);
    expect(res.body.user).toMatchObject({ email: 'new.user@episup.edu', role: 'student' });
    expect(res.body.clubRoles).toEqual({});
    const cookie = refreshCookie(res);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\/api\/auth/);
    expect(res.body.refreshToken).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain(cookieValue(cookie));
  });

  it('stores only a hash: the response and the user document never contain the plaintext password', async () => {
    const res = await testApp().post('/api/auth/register').send(body());
    expect(JSON.stringify(res.body)).not.toContain(PASSWORD);
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.preferences).toBeUndefined();
    const stored = await User.findOne({ email: 'new.user@episup.edu' }).select('+passwordHash').lean();
    expect(stored!.passwordHash).not.toBe(PASSWORD);
    expect(await bcrypt.compare(PASSWORD, stored!.passwordHash)).toBe(true);
    // Only the SHA-256 of the refresh token is persisted, never the token itself.
    const raw = cookieValue(refreshCookie(res));
    const rows = await RefreshToken.find().lean();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.tokenHash).toBe(sha256(raw));
    expect(rows[0]!.tokenHash).not.toBe(raw);
  });

  it('forces role "student" on registration even when the body asks for "admin" or "faculty"', async () => {
    for (const [i, role] of ['admin', 'faculty', 'club_admin'].entries()) {
      const res = await testApp().post('/api/auth/register').send(body({ email: `r${i}@episup.edu`, role }));
      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('student');
      const stored = await User.findOne({ email: `r${i}@episup.edu` }).lean();
      expect(stored!.role).toBe('student');
    }
  });

  it('rejects a duplicate email with 409 EMAIL_TAKEN', async () => {
    await testApp().post('/api/auth/register').send(body());
    const res = await testApp().post('/api/auth/register').send(body({ email: 'NEW.user@episup.edu' }));
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('EMAIL_TAKEN');
  });

  it('logs in with the correct password and rejects the wrong one with 401 INVALID_CREDENTIALS', async () => {
    await makeUser();
    const ok = await testApp().post('/api/auth/login').send({ email: 'someone@episup.edu', password: PASSWORD });
    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toEqual(expect.any(String));
    expect(ok.body.user.email).toBe('someone@episup.edu');
    const bad = await testApp().post('/api/auth/login').send({ email: 'someone@episup.edu', password: 'nope-nope-nope' });
    expect(bad.status).toBe(401);
    expect(bad.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('returns the same 401 code and a comparable response time for an unknown email and a wrong password', async () => {
    await makeUser();
    const time = async (email: string) => {
      const t0 = process.hrtime.bigint();
      const res = await testApp().post('/api/auth/login').send({ email, password: 'wrong-password-1' });
      return { res, ms: Number(process.hrtime.bigint() - t0) / 1e6 };
    };
    await time('warmup@episup.edu'); // warm the lazily-built dummy hash
    const known = await time('someone@episup.edu');
    const unknown = await time('ghost@episup.edu');
    expect(known.res.status).toBe(401);
    expect(unknown.res.status).toBe(401);
    expect(unknown.res.body).toEqual(known.res.body);
    // Without a dummy comparison the unknown path would return in a few ms against ~250 ms.
    expect(unknown.ms).toBeGreaterThan(known.ms * 0.4);
  });

  it('rate-limits to 429 after 10 failed logins for the same email within the window', async () => {
    await makeUser();
    for (let i = 0; i < 10; i++) {
      const r = await testApp().post('/api/auth/login').send({ email: 'someone@episup.edu', password: 'wrong-password-1' });
      expect(r.status).toBe(401);
    }
    const limited = await testApp().post('/api/auth/login').send({ email: 'someone@episup.edu', password: PASSWORD });
    expect(limited.status).toBe(429);
    expect(limited.body.code).toBe('RATE_LIMITED');
    // A different email from the same IP is unaffected.
    const other = await testApp().post('/api/auth/login').send({ email: 'other@episup.edu', password: 'wrong-password-1' });
    expect(other.status).toBe(401);
    // The shared store is reset in beforeEach, so this 429 cannot poison later tests.
    await loginLimiterStore.resetAll();
    await makeUser({ email: 'fresh@episup.edu' });
    expect((await login('fresh@episup.edu')).res.status).toBe(200);
  });

  it('refreshes using the cookie and issues a new refresh cookie whose value differs from the old one', async () => {
    await makeUser();
    const { agent, cookie } = await login('someone@episup.edu');
    const res = await testApp().post('/api/auth/refresh').set('Cookie', `refreshToken=${cookieValue(cookie)}`);
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.user.email).toBe('someone@episup.edu');
    const next = refreshCookie(res);
    expect(cookieValue(next)).not.toBe(cookieValue(cookie));
    expect(next).toMatch(/HttpOnly/i);
    // The successor works in turn.
    const again = await testApp().post('/api/auth/refresh').set('Cookie', `refreshToken=${cookieValue(next)}`);
    expect(again.status).toBe(200);
  });

  it('revokes the whole family and returns 401 TOKEN_REUSED when a rotated refresh token is replayed', async () => {
    await makeUser();
    const { cookie } = await login('someone@episup.edu');
    const { cookie: otherDevice } = await login('someone@episup.edu'); // family B
    const old = cookieValue(cookie);
    const rotated = await testApp().post('/api/auth/refresh').set('Cookie', `refreshToken=${old}`);
    expect(rotated.status).toBe(200);
    const successor = cookieValue(refreshCookie(rotated));

    const replay = await testApp().post('/api/auth/refresh').set('Cookie', `refreshToken=${old}`);
    expect(replay.status).toBe(401);
    expect(replay.body.code).toBe('TOKEN_REUSED');

    // The thief's replay killed the legitimate successor too.
    const sha = sha256(old);
    const familyA = (await RefreshToken.findOne({ tokenHash: sha }).lean())!.family;
    const rows = await RefreshToken.find({ family: familyA }).lean();
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.revokedAt)).toBe(true);
    const victim = await testApp().post('/api/auth/refresh').set('Cookie', `refreshToken=${successor}`);
    expect(victim.status).toBe(401);
    expect(victim.body.code).toBe('TOKEN_REUSED');

    // Reuse revokes only the compromised family: the user's other device keeps working.
    expect(rows.filter((r) => !r.revokedAt)).toHaveLength(0);
    const other = await testApp().post('/api/auth/refresh').set('Cookie', `refreshToken=${cookieValue(otherDevice)}`);
    expect(other.status).toBe(200);
  });

  it('returns 401 TOKEN_REUSED when a refresh token is replayed after logout', async () => {
    await makeUser();
    const { agent, cookie } = await login('someone@episup.edu');
    const out = await testApp().post('/api/auth/logout').set('Cookie', `refreshToken=${cookieValue(cookie)}`);
    expect(out.status).toBe(204);
    expect(refreshCookie(out)).toMatch(/refreshToken=;/);
    const replay = await testApp().post('/api/auth/refresh').set('Cookie', `refreshToken=${cookieValue(cookie)}`);
    expect(replay.status).toBe(401);
    expect(replay.body.code).toBe('TOKEN_REUSED');
  });

  it('rejects refresh with no cookie or an unknown token with 401 INVALID_REFRESH_TOKEN', async () => {
    const none = await testApp().post('/api/auth/refresh');
    expect(none.status).toBe(401);
    expect(none.body.code).toBe('INVALID_REFRESH_TOKEN');
    const junk = await testApp().post('/api/auth/refresh').set('Cookie', 'refreshToken=not-a-real-token');
    expect(junk.status).toBe(401);
    expect(junk.body.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('GET /api/auth/me returns the user and a clubRoles map derived from memberships', async () => {
    const user = await makeUser();
    const other = await makeUser({ email: 'boss@episup.edu' });
    const own = await makeClub('Robotics', user._id);
    const joined = await makeClub('Chess', other._id);
    const pending = await makeClub('Drama', other._id);
    await Membership.create({ clubId: joined._id, userId: user._id, role: 'member', status: 'active' });
    await Membership.create({ clubId: pending._id, userId: user._id, role: 'member', status: 'pending' });

    const { agent, res: loginRes } = await login('someone@episup.edu');
    const me = await agent.get('/api/auth/me').set('Authorization', `Bearer ${loginRes.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('someone@episup.edu');
    expect(me.body.user.id).toBe(String(user._id));
    expect(me.body.user.passwordHash).toBeUndefined();
    expect(me.body.user.preferences).toBeUndefined();
    // Pending memberships grant nothing.
    expect(me.body.clubRoles).toEqual({ [String(own._id)]: 'president', [String(joined._id)]: 'member' });
    expect(loginRes.body.clubRoles).toEqual(me.body.clubRoles);
  });

  it('GET /api/auth/me returns 401 with no access token', async () => {
    const none = await testApp().get('/api/auth/me');
    expect(none.status).toBe(401);
    const junk = await testApp().get('/api/auth/me').set('Authorization', 'Bearer garbage');
    expect(junk.status).toBe(401);
  });

  it('sets the refresh cookie Max-Age to 7 days when rememberMe is true and omits Max-Age when it is false', async () => {
    await makeUser();
    const remembered = await login('someone@episup.edu', { rememberMe: true });
    expect(remembered.cookie).toMatch(new RegExp(`Max-Age=${SEVEN_DAYS}`));
    const session = await login('someone@episup.edu', { rememberMe: false });
    expect(session.cookie).not.toMatch(/Max-Age/i);
    expect(session.cookie).not.toMatch(/Expires/i);
    // Rotation keeps the lifetime choice.
    const rotated = await testApp().post('/api/auth/refresh').set('Cookie', `refreshToken=${cookieValue(session.cookie)}`);
    expect(refreshCookie(rotated)).not.toMatch(/Max-Age/i);
    const rotatedRemembered = await testApp()
      .post('/api/auth/refresh')
      .set('Cookie', `refreshToken=${cookieValue(remembered.cookie)}`);
    expect(refreshCookie(rotatedRemembered)).toMatch(new RegExp(`Max-Age=${SEVEN_DAYS}`));
  });

  it('PATCH /api/auth/password requires the current password and revokes every refresh family for that user', async () => {
    const user = await makeUser();
    const a = await login('someone@episup.edu');
    const b = await login('someone@episup.edu');
    const auth = { Authorization: `Bearer ${a.res.body.accessToken}` };

    const wrong = await a.agent
      .patch('/api/auth/password')
      .set(auth)
      .send({ currentPassword: 'not-the-password', newPassword: 'Brand-new-pw-123' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.code).toBe('INVALID_CURRENT_PASSWORD');
    expect(await RefreshToken.countDocuments({ userId: user._id, revokedAt: { $exists: true } })).toBe(0);

    const ok = await a.agent
      .patch('/api/auth/password')
      .set(auth)
      .send({ currentPassword: PASSWORD, newPassword: 'Brand-new-pw-123' });
    expect(ok.status).toBe(204);

    for (const c of [a.cookie, b.cookie]) {
      const r = await testApp().post('/api/auth/refresh').set('Cookie', `refreshToken=${cookieValue(c)}`);
      expect(r.status).toBe(401);
    }
    const relog = await testApp().post('/api/auth/login').send({ email: 'someone@episup.edu', password: 'Brand-new-pw-123' });
    expect(relog.status).toBe(200);
  });

  it('PATCH /api/auth/profile updates only the names and avatar of the caller', async () => {
    await makeUser();
    const { agent, res } = await login('someone@episup.edu');
    const patched = await agent
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${res.body.accessToken}`)
      .send({ firstName: 'Renamed', role: 'admin', email: 'evil@episup.edu' });
    expect(patched.status).toBe(200);
    expect(patched.body.user).toMatchObject({ firstName: 'Renamed', role: 'student', email: 'someone@episup.edu' });
    expect(patched.body.user.preferences).toBeUndefined();
  });

  it('PATCH /api/auth/profile accepts an uploaded image data URL and rejects other schemes', async () => {
    await makeUser();
    const { agent, res } = await login('someone@episup.edu');
    const hdr = { Authorization: `Bearer ${res.body.accessToken}` };
    const dataUrl = `data:image/jpeg;base64,${'A'.repeat(30_000)}`;
    const ok = await agent.patch('/api/auth/profile').set(hdr).send({ avatarUrl: dataUrl });
    expect(ok.status).toBe(200);
    expect(ok.body.user.avatarUrl).toBe(dataUrl);
    const bad = await agent.patch('/api/auth/profile').set(hdr).send({ avatarUrl: 'javascript:alert(1)' });
    expect(bad.status).toBe(400);
    const svg = await agent.patch('/api/auth/profile').set(hdr).send({ avatarUrl: 'data:image/svg+xml;base64,AAAA' });
    expect(svg.status).toBe(400);
  });

  it('DELETE /api/auth/account returns 409 SOLE_PRESIDENT naming the clubs when the user is the only president of one', async () => {
    const user = await makeUser();
    await makeClub('Robotics', user._id);
    const shared = await makeClub('Chess', user._id);
    const co = await makeUser({ email: 'co@episup.edu' });
    await Membership.create({ clubId: shared._id, userId: co._id, role: 'president', status: 'active' });

    const { agent, res } = await login('someone@episup.edu');
    const del = await agent.delete('/api/auth/account').set('Authorization', `Bearer ${res.body.accessToken}`);
    expect(del.status).toBe(409);
    expect(del.body.code).toBe('SOLE_PRESIDENT');
    expect(del.body.message).toContain('Robotics');
    expect(del.body.message).not.toContain('Chess');
    expect(await User.countDocuments({ _id: user._id })).toBe(1);
    expect(await AuditLog.countDocuments()).toBe(0); // a refused deletion is not audited
  });

  it('DELETE /api/auth/account records an iam audit entry that still names the deleted account', async () => {
    const user = await makeUser();
    const { agent, res } = await login('someone@episup.edu');
    const del = await agent.delete('/api/auth/account').set('Authorization', `Bearer ${res.body.accessToken}`);
    expect(del.status).toBe(204);

    const rows = await AuditLog.find({}).lean();
    expect(rows.map((r) => [r.action, r.category, r.targetType, r.targetId, String(r.actorId), r.actorName])).toEqual([
      ['user.delete', 'iam', 'user', String(user._id), String(user._id), 'Some One'],
    ]);
    expect(rows[0]!.summary).toContain('someone@episup.edu');
  });

  it('DELETE /api/auth/account lowers memberCount for a join request approved while the account is being deleted', async () => {
    const user = await makeUser();
    const owner = await makeUser({ email: 'owner@episup.edu' });
    const club = await makeClub('Chess', owner._id);
    await Club.updateOne({ _id: club._id }, { memberCount: 1 });
    const pending = await Membership.create({ clubId: club._id, userId: user._id, role: 'member', status: 'pending' });
    const { agent, res } = await login('someone@episup.edu');

    // An officer's approval lands just before the row is deleted, written the way `decideMember` writes it:
    // the seat is claimed in memberCount first, then the row turns active.
    const exec = mongoose.Query.prototype.exec;
    let approved = false;
    const spy = jest.spyOn(mongoose.Query.prototype, 'exec').mockImplementation(async function (this: mongoose.Query<unknown, unknown>) {
      // `op` is set on every query at runtime (deleteOne, findOneAndDelete...) but is not in Mongoose's typings.
      const op = 'op' in this && typeof this.op === 'string' ? this.op : '';
      if (!approved && this.model.modelName === 'Membership' && /delete/i.test(op)) {
        approved = true;
        await Club.updateOne({ _id: club._id }, { $inc: { memberCount: 1 } });
        await Membership.updateOne({ _id: pending._id, status: 'pending' }, { $set: { status: 'active' } });
      }
      return exec.call(this);
    });
    try {
      const del = await agent.delete('/api/auth/account').set('Authorization', `Bearer ${res.body.accessToken}`);
      expect(del.status).toBe(204);
    } finally {
      spy.mockRestore();
    }

    expect(approved).toBe(true);
    expect(await Membership.countDocuments({ userId: user._id })).toBe(0);
    // Only the owner is left: the approved row was deleted as the active row it had become.
    expect((await Club.findById(club._id).lean())!.memberCount).toBe(1);
  });

  it('DELETE /api/auth/account promotes the first waitlister into the seat the deleted user held on a full event', async () => {
    const user = await makeUser();
    const organizer = await makeUser({ email: 'org@episup.edu' });
    const waiter = await makeUser({ email: 'waiter@episup.edu' });
    const second = await makeUser({ email: 'second@episup.edu' });
    const event = await Event.create({
      title: 'Full',
      description: 'd',
      category: 'social',
      startDate: new Date(Date.now() + 86400000),
      endDate: new Date(Date.now() + 90000000),
      location: 'Hall',
      maxCapacity: 1,
      currentRegistrations: 1,
      waitlistCount: 2,
      waitlistSeq: 2,
      waitlistEnabled: true,
      organizerId: organizer._id,
      organizerName: 'Org',
    });
    await Registration.create({ eventId: event._id, userId: user._id, status: 'confirmed', ticketCode: 'T-1' });
    await Registration.create({ eventId: event._id, userId: second._id, status: 'waitlisted', waitlistPosition: 2, ticketCode: 'T-3' });
    await Registration.create({ eventId: event._id, userId: waiter._id, status: 'waitlisted', waitlistPosition: 1, ticketCode: 'T-2' });

    const { agent, res } = await login('someone@episup.edu');
    const del = await agent.delete('/api/auth/account').set('Authorization', `Bearer ${res.body.accessToken}`);
    expect(del.status).toBe(204);

    expect((await Registration.findOne({ eventId: event._id, userId: waiter._id }).lean())?.status).toBe('confirmed');
    expect((await Registration.findOne({ eventId: event._id, userId: second._id }).lean())?.status).toBe('waitlisted');
    const after = await Event.findById(event._id).lean();
    expect({ current: after!.currentRegistrations, waitlist: after!.waitlistCount }).toEqual({ current: 1, waitlist: 1 });
  });

  it('DELETE /api/auth/account cancels the user registrations, frees the seats, and deletes the user', async () => {
    const user = await makeUser();
    const organizer = await makeUser({ email: 'org@episup.edu' });
    const club = await makeClub('Chess', organizer._id);
    await Membership.create({ clubId: club._id, userId: user._id, role: 'member', status: 'active' });
    await Club.updateOne({ _id: club._id }, { memberCount: 2 });
    const event = await Event.create({
      title: 'E',
      description: 'd',
      category: 'social',
      startDate: new Date(Date.now() + 86400000),
      endDate: new Date(Date.now() + 90000000),
      location: 'Hall',
      maxCapacity: 5,
      currentRegistrations: 1,
      organizerId: organizer._id,
      organizerName: 'Org',
    });
    await Registration.create({ eventId: event._id, userId: user._id, status: 'confirmed', ticketCode: 'T-1' });

    const { agent, res } = await login('someone@episup.edu');
    const del = await agent.delete('/api/auth/account').set('Authorization', `Bearer ${res.body.accessToken}`);
    expect(del.status).toBe(204);

    expect(await User.countDocuments({ _id: user._id })).toBe(0);
    expect(await Membership.countDocuments({ userId: user._id })).toBe(0);
    expect(await RefreshToken.countDocuments({ userId: user._id })).toBe(0);
    expect((await Event.findById(event._id).lean())!.currentRegistrations).toBe(0);
    expect((await Club.findById(club._id).lean())!.memberCount).toBe(1);
    const reg = await Registration.findOne({ eventId: event._id, userId: user._id }).lean();
    expect(reg?.status).toBe('cancelled');
    // The deleted account can no longer sign in or use its old access token.
    const me = await testApp().get('/api/auth/me').set('Authorization', `Bearer ${res.body.accessToken}`);
    expect(me.status).toBe(401);
    // requireAuth itself rejects the stale token, not just /me.
    const patched = await testApp()
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${res.body.accessToken}`)
      .send({ firstName: 'Ghost' });
    expect(patched.status).toBe(401);
  });

  it('requireAuth takes the role from the database, not the token claim', async () => {
    const user = await makeUser({ role: 'admin' });
    const token = signAccessToken(user); // claims role: admin
    const app = express();
    app.get('/whoami', requireAuth, (req, res) => void res.json(req.user));
    app.use(errorHandler);
    expect((await request(app).get('/whoami').set('Authorization', `Bearer ${token}`)).body.role).toBe('admin');
    await User.updateOne({ _id: user._id }, { role: 'student' });
    expect((await request(app).get('/whoami').set('Authorization', `Bearer ${token}`)).body).toEqual({
      id: String(user._id),
      role: 'student',
    });
  });

  it('rate-limits wrong current-password guesses on PATCH /api/auth/password to 429', async () => {
    await makeUser();
    const { res } = await login('someone@episup.edu');
    const auth = { Authorization: `Bearer ${res.body.accessToken}` };
    for (let i = 0; i < 10; i++) {
      const r = await testApp().patch('/api/auth/password').set(auth).send({ currentPassword: 'guess-guess-1', newPassword: 'Brand-new-pw-123' });
      expect(r.status).toBe(400);
    }
    const limited = await testApp().patch('/api/auth/password').set(auth).send({ currentPassword: PASSWORD, newPassword: 'Brand-new-pw-123' });
    expect(limited.status).toBe(429);
    expect(limited.body.code).toBe('RATE_LIMITED');
  });
});
