import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HTTP_INTERCEPTORS, HttpClient, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { httpInterceptorProviders, AuthInterceptor, RetryTimeoutInterceptor, LoadingInterceptor, ErrorInterceptor } from './index';
import { appConfig } from '../../app.config';
import { AuthService } from '../services/auth.service';
import { LoggerService } from '../logging/logger.service';

/** The registered chain, wired exactly as app.config wires it, against a stub AuthService. */
describe('HTTP interceptor chain (ledger C10)', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let token: string;
  let auth: { getAccessToken: jest.Mock; refreshToken: jest.Mock; logout: jest.Mock };
  let snackBar: { open: jest.Mock };
  let router: { navigate: jest.Mock };

  const tick = () => new Promise<void>(r => setTimeout(r));

  beforeEach(() => {
    token = 'old';
    auth = {
      getAccessToken: jest.fn(() => token),
      refreshToken: jest.fn(async () => (token = 'new')),
      logout: jest.fn(),
    };
    snackBar = { open: jest.fn() };
    router = { navigate: jest.fn() };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        ...httpInterceptorProviders,
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
        { provide: MatSnackBar, useValue: snackBar },
        { provide: LoggerService, useValue: { warn: jest.fn(), error: jest.fn(), info: jest.fn(), debug: jest.fn() } },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('registers Auth, Retry, Loading, Error in that order', () => {
    // Read what the application actually registers, not just the exported array.
    const providers = (appConfig.providers as unknown[]).filter(
      (p): p is { provide: unknown; useClass: unknown } => typeof p === 'object' && p !== null && (p as { provide?: unknown }).provide === HTTP_INTERCEPTORS,
    );
    const registered = providers.map(p => p.useClass);
    expect(registered).toEqual([AuthInterceptor, RetryTimeoutInterceptor, LoadingInterceptor, ErrorInterceptor]);
  });

  it('an expired access token refreshes and replays without logout, redirect or an error toast', async () => {
    const next = jest.fn();
    http.get('/api/events').subscribe(next);

    controller.expectOne('/api/events').flush({ code: 'UNAUTHENTICATED', message: 'x' }, { status: 401, statusText: 'Unauthorized' });
    await tick();

    const retry = controller.expectOne('/api/events');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer new');
    retry.flush({ ok: true });

    expect(next).toHaveBeenCalledWith({ ok: true });
    expect(auth.refreshToken).toHaveBeenCalledTimes(1);
    expect(auth.logout).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
    expect(snackBar.open).not.toHaveBeenCalled();
  });

  it('signs out once the refresh fails', async () => {
    auth.refreshToken.mockResolvedValue(null);
    const error = jest.fn();
    http.get('/api/events').subscribe({ error });

    controller.expectOne('/api/events').flush({ code: 'UNAUTHENTICATED', message: 'x' }, { status: 401, statusText: 'Unauthorized' });
    await tick();

    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
  });
});
