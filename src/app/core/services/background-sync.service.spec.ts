import { signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BackgroundSyncService } from './background-sync.service';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';
import { RuntimeConfigService } from '../config/runtime-config.service';

/** In-memory stand-in for the IndexedDB store the service keeps its queue in. */
const store = new Map<string, Record<string, unknown>>();
jest.mock('idb', () => ({
  openDB: jest.fn(async () => ({
    add: async (_s: string, v: { id: string }) => void store.set(v.id, v),
    put: async (_s: string, v: { id: string }) => void store.set(v.id, v),
    delete: async (_s: string, id: string) => void store.delete(id),
    getAll: async () => [...store.values()],
    count: async () => store.size,
    clear: async () => store.clear(),
  })),
}));

describe('BackgroundSyncService', () => {
  let sync: BackgroundSyncService;
  let fetchMock: jest.Mock;
  let toast: { warning: jest.Mock; error: jest.Mock };
  let auth: {
    accessToken: WritableSignal<string | null>;
    currentUser: WritableSignal<{ id: string } | null>;
    isTokenExpired: jest.Mock;
    refreshToken: jest.Mock;
  };

  const respond = (status: number): void => {
    fetchMock.mockResolvedValue({ ok: status >= 200 && status < 300, status });
  };

  beforeEach(() => {
    store.clear();
    fetchMock = jest.fn();
    (globalThis as unknown as { fetch: jest.Mock }).fetch = fetchMock;
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }); // queue without auto-syncing
    toast = { warning: jest.fn(), error: jest.fn() };
    auth = {
      accessToken: signal<string | null>('tok-1'),
      currentUser: signal<{ id: string } | null>({ id: 'u1' }),
      isTokenExpired: jest.fn().mockReturnValue(false),
      refreshToken: jest.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: ToastService, useValue: toast },
        { provide: RuntimeConfigService, useValue: { get: (_k: string, d: string) => d } },
      ],
    });
    sync = TestBed.inject(BackgroundSyncService);
  });

  async function flush(): Promise<void> {
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    await sync.syncAll();
  }

  it('sends to the API base with the in-memory access token, not a dead localStorage key', async () => {
    localStorage.setItem('cc_tokens', JSON.stringify({ accessToken: 'stale' }));
    respond(200);
    await sync.queueOperation('create', '/events/e1/register', { a: 1 });

    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/events/e1/register');
    expect((init.headers as Record<string, string>)['Authorization']).toBe('Bearer tok-1');
    expect(init.method).toBe('POST');
    expect(await sync.getPendingCount()).toBe(0);
    localStorage.removeItem('cc_tokens');
  });

  it('refreshes an expired token before replaying', async () => {
    auth.isTokenExpired.mockReturnValue(true);
    auth.refreshToken.mockImplementation(async () => {
      auth.accessToken.set('tok-2');
      return 'tok-2';
    });
    respond(200);
    await sync.queueOperation('update', '/events/e1', {});

    await flush();

    const init = fetchMock.mock.calls[0]![1] as RequestInit;
    expect((init.headers as Record<string, string>)['Authorization']).toBe('Bearer tok-2');
  });

  it.each([401, 403, 404, 409])('a %i is terminal: dropped after one attempt and reported, not silently deleted', async status => {
    respond(status);
    await sync.queueOperation('create', '/events/e1/register', {});

    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await sync.getPendingCount()).toBe(0);
    expect(toast.warning).toHaveBeenCalledTimes(1);
  });

  it('retries a server error, then drops and reports it after the retry budget', async () => {
    respond(503);
    await sync.queueOperation('create', '/events/e1/register', {});

    for (let i = 0; i < 3; i++) {
      await flush();
      expect(await sync.getPendingCount()).toBe(1);
      expect(toast.warning).not.toHaveBeenCalled();
    }
    await flush();

    expect(await sync.getPendingCount()).toBe(0);
    expect(toast.warning).toHaveBeenCalledTimes(1);
  });

  it('keeps the queue while signed out instead of replaying without identity', async () => {
    auth.accessToken.set(null);
    auth.currentUser.set(null);
    auth.refreshToken.mockResolvedValue(null);
    await sync.queueOperation('create', '/events/e1/register', {});

    await flush();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(await sync.getPendingCount()).toBe(1);
  });

  it('never replays one user mutation under another user', async () => {
    respond(200);
    await sync.queueOperation('create', '/events/e1/register', {});
    auth.currentUser.set({ id: 'u2' });

    await flush();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(await sync.getPendingCount()).toBe(0);
    expect(toast.warning).toHaveBeenCalledTimes(1);
  });
});
