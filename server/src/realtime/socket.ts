import type { Server as HttpServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import type { NotificationDto } from '@contract';
import { ApiError } from '../lib/api-error';
import { verifyAccessToken } from '../lib/tokens';
import { User } from '../models';

let io: Server | undefined;

/**
 * Attaches Socket.io to the API's HTTP server, so it shares the origin (no CORS, first-party cookies).
 * The handshake is authenticated like `requireAuth`: a verified token AND a user row that still exists.
 * Each user joins the room named by their id; that room is the only delivery address.
 *
 * A socket outlives nothing it was not authorised for: when the 15-minute access token expires the server
 * disconnects the socket. The client refreshes its token over REST and reconnects with the new one.
 */
export function createSocketServer(httpServer: HttpServer): Server {
  const server = new Server(httpServer);

  server.use(async (socket, next) => {
    try {
      const token: unknown = socket.handshake.auth?.['token'];
      if (typeof token !== 'string' || token === '') throw ApiError.unauthorized('UNAUTHENTICATED');
      const claims = verifyAccessToken(token);
      if (!(await User.exists({ _id: claims.sub }))) throw ApiError.unauthorized('UNAUTHENTICATED');
      // The signature is already verified, and `verify` enforced an `exp` for any token that expires.
      const decoded = jwt.decode(token);
      const exp = typeof decoded === 'object' && typeof decoded?.exp === 'number' ? decoded.exp : 0;
      socket.data['userId'] = claims.sub;
      socket.data['expiresAtMs'] = exp * 1000;
      next();
    } catch (err) {
      next(new Error(err instanceof ApiError ? err.code : 'UNAUTHENTICATED'));
    }
  });

  server.on('connection', (socket) => {
    void socket.join(socket.data['userId'] as string);
    const timer = setTimeout(() => socket.disconnect(true), Math.max(0, (socket.data['expiresAtMs'] as number) - Date.now()));
    timer.unref();
    socket.on('disconnect', () => clearTimeout(timer));
  });

  io = server;
  return server;
}

/** Pushes to every socket of one user, and to nobody else. A no-op while no socket server is attached. */
export function emitToUser(userId: string, event: 'notification', payload: NotificationDto): void {
  io?.to(userId).emit(event, payload);
}
