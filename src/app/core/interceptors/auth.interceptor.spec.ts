import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { HTTP_INTERCEPTORS, HttpClient } from '@angular/common/http';
import { AuthInterceptor } from './auth.interceptor';
import { AuthService } from '../services/auth.service';

describe('AuthInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let token: string | null;
  let auth: { getAccessToken: jest.Mock; refreshToken: jest.Mock; logout: jest.Mock };

  const flush401 = (req: ReturnType<HttpTestingController['expectOne']>) =>
    req.flush({ code: 'UNAUTHENTICATED', message: 'x' }, { status: 401, statusText: 'Unauthorized' });
  const tick = () => new Promise<void>(r => setTimeout(r));

  beforeEach(() => {
    token = null;
    auth = {
      getAccessToken: jest.fn(() => token),
      refreshToken: jest.fn(),
      logout: jest.fn(),
    };

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('adds the bearer token when one exists', () => {
    token = 'abc';
    http.get('/api/test').subscribe();
    const req = controller.expectOne('/api/test');
    expect(req.request.headers.get('Authorization')).toBe('Bearer abc');
    req.flush({});
  });

  it('sends no Authorization header without a token', () => {
    http.get('/api/test').subscribe();
    const req = controller.expectOne('/api/test');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it.each(['login', 'register', 'refresh'])('does not attach the token to /api/auth/%s', name => {
    token = 'abc';
    http.post(`/api/auth/${name}`, {}).subscribe();
    const req = controller.expectOne(`/api/auth/${name}`);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('attaches the token to /api/auth/me', () => {
    token = 'abc';
    http.get('/api/auth/me').subscribe();
    const req = controller.expectOne('/api/auth/me');
    expect(req.request.headers.get('Authorization')).toBe('Bearer abc');
    req.flush({});
  });

  it('on 401 refreshes the token and retries the original request once, without logging out', async () => {
    token = 'old';
    auth.refreshToken.mockImplementation(async () => (token = 'new'));
    const next = jest.fn();

    http.get('/api/test').subscribe(next);
    flush401(controller.expectOne('/api/test'));
    await tick();

    const retry = controller.expectOne('/api/test');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer new');
    retry.flush({ ok: true });

    expect(next).toHaveBeenCalledWith({ ok: true });
    expect(auth.refreshToken).toHaveBeenCalledTimes(1);
    expect(auth.logout).not.toHaveBeenCalled();
  });

  it('does not loop when the retried request also 401s', async () => {
    token = 'old';
    auth.refreshToken.mockImplementation(async () => (token = 'new'));
    const error = jest.fn();

    http.get('/api/test').subscribe({ error });
    flush401(controller.expectOne('/api/test'));
    await tick();
    flush401(controller.expectOne('/api/test'));
    await tick();

    expect(error).toHaveBeenCalledTimes(1);
    expect(auth.refreshToken).toHaveBeenCalledTimes(1);
    controller.expectNone('/api/test');
  });

  it('logs out only after the refresh itself fails', async () => {
    token = 'old';
    auth.refreshToken.mockResolvedValue(null);
    const error = jest.fn();

    http.get('/api/test').subscribe({ error });
    flush401(controller.expectOne('/api/test'));
    expect(auth.logout).not.toHaveBeenCalled();
    await tick();

    expect(auth.refreshToken).toHaveBeenCalledTimes(1);
    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0][0].status).toBe(401);
  });

  it('logs out when the refresh call itself rejects', async () => {
    token = 'old';
    auth.refreshToken.mockRejectedValue(new Error('network'));
    const error = jest.fn();

    http.get('/api/test').subscribe({ error });
    flush401(controller.expectOne('/api/test'));
    await tick();

    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('queues concurrent 401s behind a single refresh and replays them all', async () => {
    token = 'old';
    let resolve!: (t: string) => void;
    auth.refreshToken.mockReturnValue(new Promise<string>(r => (resolve = r)));
    const a = jest.fn();
    const b = jest.fn();
    const c = jest.fn();

    http.get('/api/a').subscribe(a);
    http.get('/api/b').subscribe(b);
    http.get('/api/c').subscribe(c);
    flush401(controller.expectOne('/api/a'));
    flush401(controller.expectOne('/api/b'));
    flush401(controller.expectOne('/api/c'));

    expect(auth.refreshToken).toHaveBeenCalledTimes(1);
    token = 'new';
    resolve('new');
    await tick();

    for (const url of ['/api/a', '/api/b', '/api/c']) {
      const r = controller.expectOne(url);
      expect(r.request.headers.get('Authorization')).toBe('Bearer new');
      r.flush({ url });
    }
    expect(a).toHaveBeenCalledWith({ url: '/api/a' });
    expect(b).toHaveBeenCalledWith({ url: '/api/b' });
    expect(c).toHaveBeenCalledWith({ url: '/api/c' });
    expect(auth.refreshToken).toHaveBeenCalledTimes(1);
    expect(auth.logout).not.toHaveBeenCalled();
  });

  it('replays a request that 401s after the refresh already emitted, instead of hanging', async () => {
    token = 'old';
    auth.refreshToken.mockImplementation(async () => (token = 'new'));
    const first = jest.fn();
    const late = jest.fn();

    // Both go out carrying the old token; the first 401 triggers and completes a refresh.
    http.get('/api/first').subscribe(first);
    http.get('/api/late').subscribe(late);
    flush401(controller.expectOne('/api/first'));
    await tick();
    controller.expectOne('/api/first').flush({ ok: 1 });

    // The slow request only now comes back 401, after the refresh has emitted.
    flush401(controller.expectOne('/api/late'));
    await tick();

    const replay = controller.expectOne('/api/late');
    expect(replay.request.headers.get('Authorization')).toBe('Bearer new');
    replay.flush({ ok: 2 });

    expect(late).toHaveBeenCalledWith({ ok: 2 });
    expect(auth.refreshToken).toHaveBeenCalledTimes(1);
  });

  it('starts a fresh refresh for a later expiry rather than reusing the previous result', async () => {
    token = 'old';
    auth.refreshToken.mockImplementationOnce(async () => (token = 'second')).mockImplementationOnce(async () => (token = 'third'));

    http.get('/api/one').subscribe();
    flush401(controller.expectOne('/api/one'));
    await tick();
    controller.expectOne('/api/one').flush({});

    http.get('/api/two').subscribe();
    flush401(controller.expectOne('/api/two'));
    await tick();
    const retry = controller.expectOne('/api/two');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer third');
    retry.flush({});
    expect(auth.refreshToken).toHaveBeenCalledTimes(2);
  });

  it.each(['login', 'register', 'refresh', 'logout'])('does not refresh on a 401 from /api/auth/%s', async name => {
    token = 'abc';
    const error = jest.fn();
    http.post(`/api/auth/${name}`, {}).subscribe({ error });
    flush401(controller.expectOne(`/api/auth/${name}`));
    await tick();

    expect(auth.refreshToken).not.toHaveBeenCalled();
    expect(auth.logout).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledTimes(1);
  });
});
