import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { Types } from 'mongoose';
import { audit, requireAuth, requireClubRole, requireRole } from '../src/middleware';
import { errorHandler } from '../src/middleware/error-handler';
import { env } from '../src/config/env';
import { signAccessToken } from '../src/lib/tokens';
import { recordAudit } from '../src/modules/audit/audit.service';
import { AuditLog, Club, Membership, User } from '../src/models';
import { withDb } from './helpers/db';
import '../src/db/plugins';

jest.setTimeout(20000);
withDb();

function app() {
  const a = express();
  a.use(express.json());
  a.get('/me', requireAuth, (req, res) => res.json(req.user));
  a.get('/admin-only', requireAuth, requireRole('admin'), (_req, res) => res.json({ ok: true }));
  a.get(
    '/clubs/:clubId/manage',
    requireAuth,
    requireClubRole((req) => String(req.params['clubId']), 'president'),
    (_req, res) => res.json({ ok: true }),
  );
  a.get(
    '/clubs/:clubId/officer-or-above',
    requireAuth,
    requireClubRole((req) => String(req.params['clubId']), 'officer'),
    (_req, res) => res.json({ ok: true }),
  );
  a.post(
    '/audited',
    requireAuth,
    audit(() => ({ action: 'club.approve', targetType: 'club', targetId: 'abc', summary: 'Approved', category: 'governance' })),
    (_req, res) => res.status(204).end(),
  );
  a.post(
    '/audited-fail',
    requireAuth,
    audit(() => ({ action: 'club.approve', targetType: 'club', targetId: 'abc', summary: 'Approved', category: 'governance' })),
    (_req, res) => res.status(400).json({ code: 'NOPE' }),
  );
  a.use(errorHandler);
  return a;
}

let n = 0;
async function makeUser(role: 'student' | 'faculty' | 'admin' = 'student') {
  n += 1;
  return User.create({ email: `u${n}@episup.edu`, passwordHash: 'x', firstName: 'U', lastName: String(n), role });
}
const bearer = (u: { _id: Types.ObjectId; role: 'student' | 'faculty' | 'admin' }) => `Bearer ${signAccessToken(u)}`;

async function makeClub(president: Types.ObjectId) {
  n += 1;
  return Club.create({
    name: `Club ${n}`,
    description: 'd',
    category: 'tech',
    presidentId: president,
    presidentName: 'P',
    createdBy: president,
    approvalStatus: 'approved',
  });
}

describe('authorization', () => {
  it('rejects a request with no Authorization header with 401 UNAUTHENTICATED', async () => {
    const res = await request(app()).get('/me');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a malformed or expired access token with 401, not 500', async () => {
    const u = await makeUser();
    const malformed = await request(app()).get('/me').set('Authorization', 'Bearer not.a.jwt');
    expect(malformed.status).toBe(401);
    const expired = jwt.sign({ sub: String(u._id), role: 'student', jti: 'j', exp: Math.floor(Date.now() / 1000) - 60 }, env.JWT_ACCESS_SECRET);
    const res = await request(app()).get('/me').set('Authorization', `Bearer ${expired}`);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_TOKEN');
  });

  it('rejects a token signed with the wrong secret with 401', async () => {
    const u = await makeUser();
    const forged = jwt.sign({ sub: String(u._id), role: 'admin', jti: 'j' }, 'a-completely-different-secret-value-0123456789');
    const res = await request(app()).get('/me').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_TOKEN');
  });

  it('requireRole returns 403 FORBIDDEN for a student on an admin-only route', async () => {
    const student = await makeUser('student');
    const admin = await makeUser('admin');
    const denied = await request(app()).get('/admin-only').set('Authorization', bearer(student));
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe('FORBIDDEN');
    const ok = await request(app()).get('/admin-only').set('Authorization', bearer(admin));
    expect(ok.status).toBe(200);
  });

  it('takes the role from the database, not the token claim', async () => {
    const demoted = await makeUser('student');
    const res = await request(app())
      .get('/admin-only')
      .set('Authorization', bearer({ _id: demoted._id, role: 'admin' }));
    expect(res.status).toBe(403);
  });

  it('requireClubRole allows a club president and rejects a plain member with 403', async () => {
    const president = await makeUser();
    const member = await makeUser();
    const pending = await makeUser();
    const club = await makeClub(president._id);
    await Membership.create({ clubId: club._id, userId: president._id, role: 'president', status: 'active' });
    await Membership.create({ clubId: club._id, userId: member._id, role: 'member', status: 'active' });
    // A pending president row must confer nothing.
    await Membership.create({ clubId: club._id, userId: pending._id, role: 'president', status: 'pending' });

    // The president also presides over another club; that must not grant anything on `club`.
    const otherPresident = await makeUser();
    const officer = await makeUser();
    const otherClub = await makeClub(otherPresident._id);
    await Membership.create({ clubId: otherClub._id, userId: otherPresident._id, role: 'president', status: 'active' });
    await Membership.create({ clubId: club._id, userId: officer._id, role: 'officer', status: 'active' });
    const crossDenied = await request(app()).get(`/clubs/${club._id}/manage`).set('Authorization', bearer(otherPresident));
    expect(crossDenied.status).toBe(403);
    expect((await request(app()).get(`/clubs/${otherClub._id}/manage`).set('Authorization', bearer(otherPresident))).status).toBe(200);
    // An officer does not satisfy a president-only route.
    expect((await request(app()).get(`/clubs/${club._id}/manage`).set('Authorization', bearer(officer))).status).toBe(403);
    // A president satisfies an officer-level requirement; a plain member does not.
    expect((await request(app()).get(`/clubs/${club._id}/officer-or-above`).set('Authorization', bearer(president))).status).toBe(200);
    expect((await request(app()).get(`/clubs/${club._id}/officer-or-above`).set('Authorization', bearer(officer))).status).toBe(200);
    expect((await request(app()).get(`/clubs/${club._id}/officer-or-above`).set('Authorization', bearer(member))).status).toBe(403);

    const url = `/clubs/${club._id}/manage`;
    expect((await request(app()).get(url).set('Authorization', bearer(president))).status).toBe(200);
    const denied = await request(app()).get(url).set('Authorization', bearer(member));
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe('FORBIDDEN');
    expect((await request(app()).get(url).set('Authorization', bearer(pending))).status).toBe(403);
  });

  it('requireClubRole allows a platform admin for any club', async () => {
    const admin = await makeUser('admin');
    const owner = await makeUser();
    const club = await makeClub(owner._id);
    const res = await request(app()).get(`/clubs/${club._id}/manage`).set('Authorization', bearer(admin));
    expect(res.status).toBe(200);
  });

  it('requireClubRole returns 404 when the club id is not a valid ObjectId', async () => {
    const student = await makeUser();
    const admin = await makeUser('admin');
    for (const id of ['not-an-id', '123456789012', 'zzzzzzzzzzzzzzzzzzzzzzzz']) {
      for (const u of [student, admin]) {
        const res = await request(app()).get(`/clubs/${id}/manage`).set('Authorization', bearer(u));
        expect(res.status).toBe(404);
      }
    }
  });

  it('recordAudit writes an auditlogs document with actorId, action, targetType, targetId and category', async () => {
    const admin = await makeUser('admin');
    await recordAudit({ id: String(admin._id), name: 'Ada Admin' }, 'club.approve', { type: 'club', id: 'c1' }, 'Approved Robotics', 'governance');
    const rows = await AuditLog.find().lean();
    expect(rows).toHaveLength(1);
    expect(String(rows[0]!.actorId)).toBe(String(admin._id));
    expect(rows[0]).toMatchObject({ actorName: 'Ada Admin', action: 'club.approve', targetType: 'club', targetId: 'c1', category: 'governance' });
  });

  it('recordAudit swallows a failed write so the mutation still succeeds', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(recordAudit({ id: 'not-an-object-id', name: 'x' }, 'a', { type: 't', id: 'i' }, 's', 'iam')).resolves.toBeUndefined();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it('audit middleware records after a successful response and not after a failed one', async () => {
    const admin = await makeUser('admin');
    // Failing request first: if failures were audited, its row would exist before the success row does.
    const fail = await request(app()).post('/audited-fail').set('Authorization', bearer(admin));
    expect(fail.status).toBe(400);
    const ok = await request(app()).post('/audited').set('Authorization', bearer(admin));
    expect(ok.status).toBe(204);
    // The rows are written asynchronously after 'finish'; poll (real timer: the write is a DB side effect).
    for (let i = 0; i < 100 && (await AuditLog.countDocuments()) < 1; i += 1) {
      await new Promise((r) => setTimeout(r, 20));
    }
    await new Promise((r) => setTimeout(r, 50)); // let a wrongly-audited failure land too
    const rows = await AuditLog.find().lean();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.action).toBe('club.approve');
    expect(String(rows[0]!.actorId)).toBe(String(admin._id));
    expect(rows[0]!.actorName).toBe('U ' + admin.lastName);
  });
});
