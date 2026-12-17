import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import jwt from 'jsonwebtoken';
import { io as connect, type Socket as ClientSocket } from 'socket.io-client';
import type { Server as IoServer } from 'socket.io';
import type { NotificationDto } from '@contract';
import { env } from '../src/config/env';
import { signAccessToken } from '../src/lib/tokens';
import { notify } from '../src/modules/notifications/notifications.service';
import { createSocketServer } from '../src/realtime/socket';
import { User } from '../src/models';
import { withDb } from './helpers/db';
import '../src/db/plugins';

jest.setTimeout(20000);
withDb();

let http: HttpServer;
let ioServer: IoServer;
let url: string;
const clients: ClientSocket[] = [];
let n = 0;

beforeAll(async () => {
  http = createServer();
  ioServer = createSocketServer(http);
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
});

afterEach(() => {
  for (const c of clients.splice(0)) c.close();
});

afterAll(async () => {
  // Closing the io server also closes the attached http server.
  await new Promise<void>((resolve) => void ioServer.close(() => resolve()));
});

async function makeUser() {
  n += 1;
  const u = await User.create({ email: `rt${n}@episup.edu`, passwordHash: 'x', firstName: 'Rae', lastName: String(n), role: 'student' });
  return { id: String(u._id), token: signAccessToken(u), doc: u };
}

/** Resolves with the socket once connected, or rejects with the handshake error. */
function open(token?: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const s = connect(url, { auth: token === undefined ? {} : { token }, reconnection: false, transports: ['websocket'] });
    clients.push(s);
    s.on('connect', () => resolve(s));
    s.on('connect_error', (err) => reject(err));
  });
}

const collect = (s: ClientSocket) => {
  const got: NotificationDto[] = [];
  s.on('notification', (p: NotificationDto) => got.push(p));
  return got;
};

const until = async (cond: () => boolean, ms = 3000) => {
  const end = Date.now() + ms;
  while (!cond() && Date.now() < end) await new Promise((r) => setTimeout(r, 10));
  if (!cond()) throw new Error('condition not met in time');
};

const payload = { type: 'system' as const, title: 'Hello', message: 'World' };

it('rejects a socket handshake with no access token', async () => {
  await expect(open()).rejects.toThrow(/UNAUTHENTICATED/);
});

it('rejects a handshake with an expired or wrongly signed token', async () => {
  const u = await makeUser();
  const claims = { sub: u.id, role: 'student', jti: 'x' };
  const expired = jwt.sign(claims, env.JWT_ACCESS_SECRET, { algorithm: 'HS256', expiresIn: -10 });
  const forged = jwt.sign(claims, 'not-the-server-secret-not-the-server-secret', { algorithm: 'HS256', expiresIn: 60 });
  await expect(open(expired)).rejects.toThrow(/INVALID_TOKEN/);
  await expect(open(forged)).rejects.toThrow(/INVALID_TOKEN/);
  await expect(open('garbage')).rejects.toThrow(/INVALID_TOKEN/);
});

it('rejects a valid token whose user no longer exists', async () => {
  const u = await makeUser();
  await User.deleteOne({ _id: u.id });
  await expect(open(u.token)).rejects.toThrow(/UNAUTHENTICATED/);
});

it('joins the authenticated user to a room named by their user id', async () => {
  const u = await makeUser();
  await open(u.token);
  await until(() => ioServer.sockets.adapter.rooms.get(u.id)?.size === 1);
  expect(ioServer.sockets.adapter.rooms.get(u.id)?.size).toBe(1);
});

it('delivers a notification to its owner socket and to no other connected socket', async () => {
  const a = await makeUser();
  const b = await makeUser();
  const sa = await open(a.token);
  const sb = await open(b.token);
  const gotA = collect(sa);
  const gotB = collect(sb);
  await until(() => ioServer.sockets.adapter.rooms.has(a.id) && ioServer.sockets.adapter.rooms.has(b.id));

  await notify([a.id], { ...payload, title: 'for A' });
  await until(() => gotA.length === 1);
  // B is connected and listening: its own notification proves the channel works, and it must be the only thing B sees.
  await notify([b.id], { ...payload, title: 'for B' });
  await until(() => gotB.length === 1);
  await new Promise((r) => setTimeout(r, 100));

  expect(gotA).toHaveLength(1);
  expect(gotA[0]).toMatchObject({ userId: a.id, title: 'for A', isRead: false, type: 'system' });
  expect(typeof gotA[0]?.id).toBe('string');
  expect(typeof gotA[0]?.createdAt).toBe('string');
  expect(gotA[0]).not.toHaveProperty('_id');
  expect(gotB).toHaveLength(1);
  expect(gotB[0]).toMatchObject({ userId: b.id, title: 'for B' });
});

it('disconnects a socket when its access token expires', async () => {
  const u = await makeUser();
  const short = jwt.sign({ sub: u.id, role: 'student', jti: 'y' }, env.JWT_ACCESS_SECRET, { algorithm: 'HS256', expiresIn: 1 });
  const s = await open(short);
  const reason = await new Promise<string>((resolve) => s.on('disconnect', resolve));
  expect(reason).toBe('io server disconnect');
});
