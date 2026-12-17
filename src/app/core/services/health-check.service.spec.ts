import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { RuntimeConfigService } from '../config/runtime-config.service';
import { AuthService } from './auth.service';
import { HealthCheckService } from './health-check.service';

describe('HealthCheckService', () => {
  let service: HealthCheckService;
  let http: HttpTestingController;
  let authenticated: boolean;
  let config: { apiBaseUrl?: string; version?: string } | undefined;

  const run = async (apiOk: boolean) => {
    const result = service.checkHealth();
    // checkHealth awaits the config before the probe goes out.
    await Promise.resolve();
    await Promise.resolve();
    const req = http.expectOne(r => r.url.endsWith('/health'));
    if (apiOk) req.flush({ ok: true });
    else req.flush('down', { status: 503, statusText: 'Service Unavailable' });
    return result;
  };

  beforeEach(() => {
    authenticated = true;
    config = { apiBaseUrl: '/api', version: '2.0.0' };
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { ready: Promise.resolve({ active: {} }) },
    });
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: RuntimeConfigService, useValue: { load: () => of(config) } },
        { provide: AuthService, useValue: { isAuthenticated: () => authenticated } },
      ],
    });
    service = TestBed.inject(HealthCheckService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    delete (navigator as unknown as Record<string, unknown>)['serviceWorker'];
  });

  it('is healthy when every probe passes, and reports the configured version', async () => {
    const result = await run(true);
    expect(result.status).toBe('healthy');
    expect(result.checks).toEqual({ api: true, auth: true, storage: true, serviceWorker: true });
    expect(result.version).toBe('2.0.0');
  });

  it('is degraded when only the API is down', async () => {
    const result = await run(false);
    expect(result.status).toBe('degraded');
    expect(result.checks.api).toBe(false);
    expect(result.checks.storage).toBe(true);
  });

  it('is unhealthy when nothing passes', async () => {
    authenticated = false;
    const realStorage = Object.getOwnPropertyDescriptor(window, 'localStorage')!;
    Object.defineProperty(window, 'localStorage', { configurable: true, value: { setItem: () => { throw new Error('quota'); }, removeItem: () => undefined } });
    delete (navigator as unknown as Record<string, unknown>)['serviceWorker'];
    const result = await run(false);
    Object.defineProperty(window, 'localStorage', realStorage);
    expect(result.checks).toEqual({ api: false, auth: false, storage: false, serviceWorker: false });
    expect(result.status).toBe('unhealthy');
  });

  it('treats a service worker that never becomes active, or rejects, as down', async () => {
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { ready: Promise.resolve({ active: null }) } });
    expect((await run(true)).checks.serviceWorker).toBe(false);

    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { ready: Promise.reject(new Error('x')) } });
    expect((await run(true)).checks.serviceWorker).toBe(false);
  });

  it('falls back to /api and 0.1.0 when the config names neither', async () => {
    config = undefined;
    const result = await run(true);
    expect(result.version).toBe('0.1.0');
  });

  it('quickCheck answers ok', async () => {
    let out: unknown;
    service.quickCheck().subscribe(v => (out = v));
    expect(out).toEqual({ status: 'ok' });
  });
});
