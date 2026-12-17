import { TestBed, fakeAsync, tick, discardPeriodicTasks } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { HTTP_INTERCEPTORS, HttpClient } from '@angular/common/http';
import { RetryTimeoutInterceptor } from './retry-timeout.interceptor';
import { LoggerService } from '../logging/logger.service';

describe('RetryTimeoutInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        { provide: LoggerService, useValue: { warn: jest.fn(), error: jest.fn(), info: jest.fn(), debug: jest.fn() } },
        { provide: HTTP_INTERCEPTORS, useClass: RetryTimeoutInterceptor, multi: true },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  const fail = (url: string, status: number, headers: Record<string, string> = {}) =>
    controller.expectOne(url).flush({ message: 'x' }, { status, statusText: 'err', headers });

  it.each([
    ['POST', () => http.post('/api/x', {})],
    ['PATCH', () => http.patch('/api/x', {})],
    ['PUT', () => http.put('/api/x', {})],
    ['DELETE', () => http.delete('/api/x')],
  ])('does not retry a %s on 503', fakeAsync((_m: string, send: () => ReturnType<HttpClient['get']>) => {
    const error = jest.fn();
    send().subscribe({ error });

    fail('/api/x', 503);
    tick(60_000);

    controller.expectNone('/api/x');
    expect(error).toHaveBeenCalledTimes(1);
  }));

  it('retries a GET on 503 up to MAX_RETRIES times', fakeAsync(() => {
    const error = jest.fn();
    http.get('/api/x').subscribe({ error });

    // One original attempt plus three retries.
    for (let attempt = 0; attempt < 4; attempt++) {
      fail('/api/x', 503);
      tick(20_000);
    }

    controller.expectNone('/api/x');
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0][0].status).toBe(503);
  }));

  it('does not retry a GET on 404', fakeAsync(() => {
    const error = jest.fn();
    http.get('/api/x').subscribe({ error });
    fail('/api/x', 404);
    tick(60_000);
    controller.expectNone('/api/x');
    expect(error).toHaveBeenCalledTimes(1);
  }));

  it('succeeds when a retry gets through', fakeAsync(() => {
    const next = jest.fn();
    http.get('/api/x').subscribe(next);
    fail('/api/x', 503);
    tick(20_000);
    controller.expectOne('/api/x').flush({ ok: true });
    expect(next).toHaveBeenCalledWith({ ok: true });
  }));

  it('honours a Retry-After header on 429', fakeAsync(() => {
    http.get('/api/x').subscribe({ error: () => undefined });
    fail('/api/x', 429, { 'Retry-After': '7' });

    tick(6_999);
    controller.expectNone('/api/x');
    tick(1);
    controller.expectOne('/api/x').flush({ ok: true });
    discardPeriodicTasks();
  }));
});
