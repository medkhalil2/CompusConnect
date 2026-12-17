import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { io } from 'socket.io-client';
import { NotificationService } from './notification.service';
import { AuthService } from './auth.service';
import { toUser } from '../api/mappers';
import type { NotificationDto, PaginatedDto, UserDto } from '../api/dto';

jest.mock('socket.io-client', () => ({ io: jest.fn() }));

const tick = () => new Promise<void>(resolve => setTimeout(resolve, 0));

const userDto = (id: string): UserDto => ({
  id,
  email: `${id}@episup.edu`,
  firstName: 'Test',
  lastName: id,
  role: 'student',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

const notifDto = (over: Partial<NotificationDto> = {}): NotificationDto => ({
  id: 'n1',
  userId: 'u1',
  type: 'system',
  title: 'Hello',
  message: 'World',
  isRead: false,
  createdAt: '2026-03-01T00:00:00.000Z',
  ...over,
});

const page = (data: NotificationDto[], over: Partial<PaginatedDto<NotificationDto>> = {}): PaginatedDto<NotificationDto> => ({
  data,
  total: data.length,
  page: 1,
  limit: 20,
  totalPages: 1,
  ...over,
});

interface FakeSocket {
  handlers: Record<string, (...args: unknown[]) => void>;
  on: jest.Mock;
  connect: jest.Mock;
  disconnect: jest.Mock;
}

function fakeSocket(): FakeSocket {
  const s: FakeSocket = {
    handlers: {},
    on: jest.fn((event: string, cb: (...args: unknown[]) => void) => {
      s.handlers[event] = cb;
      return s;
    }),
    connect: jest.fn(),
    disconnect: jest.fn(),
  };
  return s;
}

describe('NotificationService', () => {
  let service: NotificationService;
  let auth: AuthService;
  let http: HttpTestingController;

  const signIn = (id: string) => auth.currentUser.set(toUser(userDto(id)));

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'queueMicrotask', 'nextTick'] });
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigate: jest.fn() } },
      ],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    auth.accessToken.set('token-1');
    jest.spyOn(auth, 'isTokenExpired').mockReturnValue(false);
    signIn('u1');
  });

  afterEach(() => {
    http.verify();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  describe('construction', () => {
    it('does not start any timer on construction', () => {
      const setIntervalSpy = jest.spyOn(globalThis, 'setInterval');
      service = TestBed.inject(NotificationService);
      TestBed.flushEffects();
      // Ample time for the old 30 s demo interval to have fired.
      jest.advanceTimersByTime(120_000);

      expect(setIntervalSpy).not.toHaveBeenCalled();
      expect(jest.getTimerCount()).toBe(0);
      http.expectNone(() => true);
      expect(service.notifications()).toEqual([]);
      setIntervalSpy.mockRestore();
    });
  });

  describe('with the service constructed', () => {
    beforeEach(() => {
      service = TestBed.inject(NotificationService);
    });

    it('getNotifications returns the server page, and page 2 is not empty', async () => {
      const result = service.getNotifications(2, 2);
      const req = http.expectOne(r => r.url === '/api/notifications');
      expect(req.request.params.get('page')).toBe('2');
      expect(req.request.params.get('limit')).toBe('2');
      req.flush(page([notifDto({ id: 'n3' }), notifDto({ id: 'n4' })], { page: 2, limit: 2, total: 4, totalPages: 2 }));

      const res = await result;
      expect(res.page).toBe(2);
      expect(res.total).toBe(4);
      expect(res.data.map(n => n.id)).toEqual(['n3', 'n4']);
      expect(res.data[0].createdAt).toBeInstanceOf(Date);
      // What the component renders is the server's page, not a slice of something else.
      expect(service.notifications().map(n => n.id)).toEqual(['n3', 'n4']);
    });

    it('unreadCount counts only the signed-in user notifications', async () => {
      const load = service.refreshUnreadCount();
      http.expectOne('/api/notifications/unread').flush({ count: 3 });
      await load;
      expect(service.unreadCount()).toBe(3);

      signIn('u2');
      expect(service.unreadCount()).toBe(0);
      expect(service.notifications()).toEqual([]);

      const other = service.refreshUnreadCount();
      http.expectOne('/api/notifications/unread').flush({ count: 1 });
      await other;
      expect(service.unreadCount()).toBe(1);

      auth.currentUser.set(null);
      expect(service.unreadCount()).toBe(0);
    });

    it('markAsRead patches /api/notifications/:id/read and updates the cache', async () => {
      const list = service.getNotifications();
      http.expectOne(r => r.url === '/api/notifications').flush(page([notifDto({ id: 'a' }), notifDto({ id: 'b' })]));
      await list;
      const count = service.refreshUnreadCount();
      http.expectOne('/api/notifications/unread').flush({ count: 2 });
      await count;

      const result = service.markAsRead('a');
      const req = http.expectOne('/api/notifications/a/read');
      expect(req.request.method).toBe('PATCH');
      req.flush(notifDto({ id: 'a', isRead: true, readAt: '2026-03-02T00:00:00.000Z' }));
      await result;

      expect(service.notifications().find(n => n.id === 'a')?.isRead).toBe(true);
      expect(service.notifications().find(n => n.id === 'a')?.readAt).toBeInstanceOf(Date);
      expect(service.unreadCount()).toBe(1);
      expect(service.unreadNotifications().map(n => n.id)).toEqual(['b']);
    });

    it('does not mark a notification read locally when the server refuses', async () => {
      const list = service.getNotifications();
      http.expectOne(r => r.url === '/api/notifications').flush(page([notifDto({ id: 'a' })]));
      await list;

      const result = service.markAsRead('a');
      http.expectOne('/api/notifications/a/read').flush({ code: 'NOT_FOUND', message: 'x' }, { status: 404, statusText: 'Not Found' });
      await expect(result).rejects.toBeDefined();
      expect(service.notifications()[0].isRead).toBe(false);
    });

    it('markAllAsRead patches read-all and zeroes the count', async () => {
      const list = service.getNotifications();
      http.expectOne(r => r.url === '/api/notifications').flush(page([notifDto({ id: 'a' }), notifDto({ id: 'b' })]));
      await list;
      const count = service.refreshUnreadCount();
      http.expectOne('/api/notifications/unread').flush({ count: 5 });
      await count;

      const result = service.markAllAsRead();
      const req = http.expectOne('/api/notifications/read-all');
      expect(req.request.method).toBe('PATCH');
      req.flush({ updated: 5 });
      await result;

      expect(service.unreadCount()).toBe(0);
      expect(service.notifications().every(n => n.isRead)).toBe(true);
    });

    it('deleteNotification deletes on the server and removes the cached row', async () => {
      const list = service.getNotifications();
      http.expectOne(r => r.url === '/api/notifications').flush(page([notifDto({ id: 'a' }), notifDto({ id: 'b' })]));
      await list;
      const count = service.refreshUnreadCount();
      http.expectOne('/api/notifications/unread').flush({ count: 2 });
      await count;

      const result = service.deleteNotification('a');
      const req = http.expectOne('/api/notifications/a');
      expect(req.request.method).toBe('DELETE');
      req.flush(null, { status: 204, statusText: 'No Content' });
      await result;

      expect(service.notifications().map(n => n.id)).toEqual(['b']);
      expect(service.unreadCount()).toBe(1);
    });

    it('reads and patches the preferences', async () => {
      const prefs = { emailAll: true, emailEventReminders: true, emailClubAnnouncements: false, emailWaitlist: true, emailDigest: false, pushEnabled: true };
      const get = service.getPreferences();
      http.expectOne('/api/me/preferences').flush(prefs);
      expect(await get).toEqual(prefs);

      const patch = service.updatePreferences({ emailDigest: true });
      const req = http.expectOne('/api/me/preferences');
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ emailDigest: true });
      req.flush({ ...prefs, emailDigest: true });
      expect((await patch).emailDigest).toBe(true);
    });

    describe('connectRealtime', () => {
      let socket: FakeSocket;

      beforeEach(() => {
        socket = fakeSocket();
        (io as unknown as jest.Mock).mockReturnValue(socket);
      });

      const connect = async () => {
        service.connectRealtime();
        await tick();
        const count = http.match('/api/notifications/unread');
        count.forEach(r => r.flush({ count: 0 }));
      };

      it('pushes a socket notification into the signal', async () => {
        await connect();
        expect(socket.connect).toHaveBeenCalled();
        expect(io).toHaveBeenCalledTimes(1);

        socket.handlers['notification'](notifDto({ id: 'live', title: 'Pushed' }));

        expect(service.notifications().map(n => n.id)).toEqual(['live']);
        expect(service.notifications()[0].createdAt).toBeInstanceOf(Date);
        expect(service.unreadCount()).toBe(1);

        // The same push delivered twice is shown once.
        socket.handlers['notification'](notifDto({ id: 'live' }));
        expect(service.notifications()).toHaveLength(1);
      });

      it('ignores a notification addressed to someone else', async () => {
        await connect();
        socket.handlers['notification'](notifDto({ id: 'foreign', userId: 'u2' }));
        expect(service.notifications()).toEqual([]);
        expect(service.unreadCount()).toBe(0);
      });

      it('connects once however many times it is called', async () => {
        await connect();
        service.connectRealtime();
        expect(io).toHaveBeenCalledTimes(1);
      });

      it('hands the socket the current access token on every (re)connect attempt', async () => {
        await connect();
        const opts = (io as unknown as jest.Mock).mock.calls[0].at(-1) as { auth: (cb: (d: unknown) => void) => void };
        const cb = jest.fn();
        opts.auth(cb);
        expect(cb).toHaveBeenLastCalledWith({ token: 'token-1' });
        auth.accessToken.set('token-2');
        opts.auth(cb);
        expect(cb).toHaveBeenLastCalledWith({ token: 'token-2' });
      });

      it('refreshes the token and reconnects when the server drops the socket on token expiry', async () => {
        await connect();
        socket.connect.mockClear();
        const refresh = jest.spyOn(auth, 'refreshToken').mockResolvedValue('token-fresh');

        socket.handlers['disconnect']('io server disconnect');
        await tick();

        expect(refresh).toHaveBeenCalledTimes(1);
        expect(socket.connect).toHaveBeenCalledTimes(1);
      });

      it('does not refresh for a plain network drop, which socket.io retries itself', async () => {
        await connect();
        const refresh = jest.spyOn(auth, 'refreshToken').mockResolvedValue('x');
        socket.handlers['disconnect']('transport close');
        await tick();
        expect(refresh).not.toHaveBeenCalled();
      });

      it('refreshes and retries when the handshake is rejected as unauthenticated, then gives up', async () => {
        await connect();
        socket.connect.mockClear();
        const refresh = jest.spyOn(auth, 'refreshToken').mockResolvedValue('t');
        for (let i = 0; i < 6; i++) {
          socket.handlers['connect_error'](new Error('UNAUTHENTICATED'));
          await tick();
        }
        expect(refresh.mock.calls.length).toBeGreaterThan(0);
        expect(refresh.mock.calls.length).toBeLessThan(6);
      });

      it('disconnectRealtime closes the socket and a later connectRealtime opens a new one', async () => {
        await connect();
        service.disconnectRealtime();
        expect(socket.disconnect).toHaveBeenCalled();
        service.connectRealtime();
        expect(io).toHaveBeenCalledTimes(2);
        await tick();
        http.match('/api/notifications/unread').forEach(r => r.flush({ count: 0 }));
      });

      it('drops the socket when the user signs out', async () => {
        await connect();
        auth.currentUser.set(null);
        TestBed.flushEffects();
        expect(socket.disconnect).toHaveBeenCalled();
      });
    });
  });

  describe('static helpers', () => {
    it('maps types to icons and colors', () => {
      expect(NotificationService.getTypeIcon('event_registration')).toBe('event_available');
      expect(NotificationService.getTypeIcon('system')).toBe('info');
      expect(NotificationService.getTypeColor('event_cancelled')).toBe('#dc2626');
      expect(NotificationService.getTypeColor('system')).toBe('#4b5563');
    });
  });
});
