import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { AuthInterceptor } from './auth.interceptor';
import { AuthService } from '../services/auth.service';
import { LoggerService } from '../logging/logger.service';
import { HTTP_INTERCEPTORS, HttpClient } from '@angular/common/http';

describe('AuthInterceptor', () => {
  let httpClient: HttpClient;
  let httpTestingController: HttpTestingController;
  let authService: { getAccessToken: jest.Mock; refreshToken: jest.Mock; logout: jest.Mock };
  let loggerService: { error: jest.Mock; warn: jest.Mock; info: jest.Mock; debug: jest.Mock };

  beforeEach(() => {
    authService = {
      getAccessToken: jest.fn(),
      refreshToken: jest.fn(),
      logout: jest.fn(),
    };
    loggerService = {
      error: jest.fn(),
      warn: jest.fn(),
      info: jest.fn(),
      debug: jest.fn(),
    };

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: LoggerService, useValue: loggerService },
        { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true },
      ],
    });

    httpClient = TestBed.inject(HttpClient);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('should add Authorization header when token exists', () => {
    authService.getAccessToken.mockReturnValue('test-access-token');

    httpClient.get('/api/test').subscribe();

    const req = httpTestingController.expectOne('/api/test');
    expect(req.request.headers.has('Authorization')).toBe(true);
    expect(req.request.headers.get('Authorization')).toBe('Bearer test-access-token');
    req.flush({ data: 'test' });
  });

  it('should not add Authorization header when no token', () => {
    authService.getAccessToken.mockReturnValue(null);

    httpClient.get('/api/test').subscribe();

    const req = httpTestingController.expectOne('/api/test');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({ data: 'test' });
  });

  it('should not add token to auth endpoints', () => {
    authService.getAccessToken.mockReturnValue('test-token');

    httpClient.post('/api/auth/login', {}).subscribe();

    const req = httpTestingController.expectOne('/api/auth/login');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({ data: 'test' });
  });

  // refreshToken() is promise-based, so the retry is dispatched on a later
  // microtask: these tests must yield before asserting on the retried request.
  it('should handle 401 and refresh token', async () => {
    authService.getAccessToken.mockReturnValue('expired-token');
    authService.refreshToken.mockResolvedValue('new-token');

    httpClient.get('/api/test').subscribe();

    const req = httpTestingController.expectOne('/api/test');
    req.flush(null, { status: 401, statusText: 'Unauthorized' });

    await Promise.resolve();

    // The interceptor should retry with new token
    const retryReq = httpTestingController.expectOne('/api/test');
    expect(retryReq.request.headers.get('Authorization')).toBe('Bearer new-token');
    retryReq.flush({ data: 'test' });
  });

  it('should logout when refresh token fails', async () => {
    authService.getAccessToken.mockReturnValue('expired-token');
    authService.refreshToken.mockResolvedValue(null);

    const errorSpy = jest.fn();
    httpClient.get('/api/test').subscribe({ error: errorSpy });

    const req = httpTestingController.expectOne('/api/test');
    req.flush(null, { status: 401, statusText: 'Unauthorized' });

    await Promise.resolve();

    expect(authService.logout).toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalled();
  });

  it('should not refresh token for auth endpoints on 401', () => {
    authService.getAccessToken.mockReturnValue('expired-token');

    httpClient.post('/api/auth/login', {}).subscribe({
      error: (err) => {
        expect(err.status).toBe(401);
      },
    });

    const req = httpTestingController.expectOne('/api/auth/login');
    req.flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(authService.refreshToken).not.toHaveBeenCalled();
  });
});