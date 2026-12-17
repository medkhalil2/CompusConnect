import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ErrorInterceptor } from './error.interceptor';
import { AuthService } from '../services/auth.service';
import { LoggerService } from '../logging/logger.service';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { HTTP_INTERCEPTORS, HttpClient, HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';

describe('ErrorInterceptor', () => {
  let httpClient: HttpClient;
  let httpTestingController: HttpTestingController;
  let authService: { logout: jest.Mock };
  let loggerService: { error: jest.Mock; warn: jest.Mock; info: jest.Mock; debug: jest.Mock };
  let router: { navigate: jest.Mock };
  let snackBar: { open: jest.Mock };

  beforeEach(() => {
    authService = { logout: jest.fn() };
    loggerService = { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() };
    router = { navigate: jest.fn() };
    snackBar = { open: jest.fn() };

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: LoggerService, useValue: loggerService },
        { provide: Router, useValue: router },
        { provide: MatSnackBar, useValue: snackBar },
        { provide: HTTP_INTERCEPTORS, useClass: ErrorInterceptor, multi: true },
      ],
    });

    httpClient = TestBed.inject(HttpClient);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('should log error and re-throw', () => {
    httpClient.get('/api/test').subscribe({
      error: (err) => {
        expect(err.status).toBe(500);
      },
    });

    const req = httpTestingController.expectOne('/api/test');
    req.flush({ message: 'Server error' }, { status: 500, statusText: 'Internal Server Error' });

    expect(loggerService.error).toHaveBeenCalledWith(
      'HTTP 500 GET /api/test',
      expect.objectContaining({ status: 500 })
    );
  });

  it('should show error snackbar for 500 errors', () => {
    httpClient.get('/api/test').subscribe({
      error: () => {},
    });

    const req = httpTestingController.expectOne('/api/test');
    req.flush({ message: 'Server error' }, { status: 500, statusText: 'Internal Server Error' });

    expect(snackBar.open).toHaveBeenCalledWith(
      'Server error. Please try again later.',
      'Dismiss',
      expect.objectContaining({ panelClass: ['snackbar-error'] })
    );
  });

  it('should show warning snackbar for 400 errors', () => {
    httpClient.get('/api/test').subscribe({
      error: () => {},
    });

    const req = httpTestingController.expectOne('/api/test');
    req.flush({ message: 'Bad request' }, { status: 400, statusText: 'Bad Request' });

    expect(snackBar.open).toHaveBeenCalledWith(
      'Bad request',
      'Dismiss',
      expect.objectContaining({ panelClass: ['snackbar-warn'] })
    );
  });

  it('should handle network error (status 0)', () => {
    httpClient.get('/api/test').subscribe({
      error: (err) => {
        expect(err.status).toBe(0);
      },
    });

    const req = httpTestingController.expectOne('/api/test');
    const errorEvent = new ErrorEvent('Network error');
    req.error(errorEvent, { status: 0, statusText: 'Unknown Error' });

    expect(snackBar.open).toHaveBeenCalledWith(
      'Network error. Please check your connection.',
      'Dismiss',
      expect.objectContaining({ panelClass: ['snackbar-error'] })
    );
  });

  it('leaves a 401 to the auth interceptor: no logout, no redirect, no toast', () => {
    const error = jest.fn();
    httpClient.get('/api/test').subscribe({ error });

    const req = httpTestingController.expectOne('/api/test');
    req.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(error.mock.calls[0][0].status).toBe(401);
    expect(authService.logout).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
    expect(snackBar.open).not.toHaveBeenCalled();
  });

  it('should not logout on 401 for auth endpoints', () => {
    httpClient.post('/api/auth/login', {}).subscribe({
      error: (err) => {
        expect(err.status).toBe(401);
      },
    });

    const req = httpTestingController.expectOne('/api/auth/login');
    req.flush({ message: 'Invalid credentials' }, { status: 401, statusText: 'Unauthorized' });

    expect(authService.logout).not.toHaveBeenCalled();
    expect(snackBar.open).not.toHaveBeenCalled();
  });

  it('should show permission denied message for 403', () => {
    httpClient.get('/api/test').subscribe({
      error: () => {},
    });

    const req = httpTestingController.expectOne('/api/test');
    req.flush({ message: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });

    expect(snackBar.open).toHaveBeenCalledWith(
      'You do not have permission to perform this action.',
      'Dismiss',
      expect.objectContaining({ panelClass: ['snackbar-warn'] })
    );
  });

  it('should show not found message for 404', () => {
    httpClient.get('/api/test').subscribe({
      error: () => {},
    });

    const req = httpTestingController.expectOne('/api/test');
    req.flush({ message: 'Not found' }, { status: 404, statusText: 'Not Found' });

    expect(snackBar.open).toHaveBeenCalledWith(
      'The requested resource was not found.',
      'Dismiss',
      expect.objectContaining({ panelClass: ['snackbar-warn'] })
    );
  });

  it('should show conflict message for 409', () => {
    httpClient.post('/api/test', {}).subscribe({
      error: () => {},
    });

    const req = httpTestingController.expectOne('/api/test');
    req.flush({ message: 'Conflict' }, { status: 409, statusText: 'Conflict' });

    expect(snackBar.open).toHaveBeenCalledWith(
      'Conflict',
      'Dismiss',
      expect.objectContaining({ panelClass: ['snackbar-warn'] })
    );
  });

  it('should show validation errors for 422', () => {
    httpClient.post('/api/test', {}).subscribe({
      error: () => {},
    });

    const req = httpTestingController.expectOne('/api/test');
    req.flush(
      { errors: { field1: ['Error 1'], field2: ['Error 2', 'Error 3'] } },
      { status: 422, statusText: 'Unprocessable Entity' }
    );

    expect(snackBar.open).toHaveBeenCalledWith(
      'Error 1, Error 2, Error 3',
      'Dismiss',
      expect.objectContaining({ panelClass: ['snackbar-warn'] })
    );
  });

  it('should show rate limit message for 429', () => {
    httpClient.get('/api/test').subscribe({
      error: () => {},
    });

    const req = httpTestingController.expectOne('/api/test');
    req.flush({ message: 'Too many requests' }, { status: 429, statusText: 'Too Many Requests' });

    expect(snackBar.open).toHaveBeenCalledWith(
      'Too many requests. Please wait and try again.',
      'Dismiss',
      expect.objectContaining({ panelClass: ['snackbar-warn'] })
    );
  });

  it('should show service unavailable message for 503', () => {
    httpClient.get('/api/test').subscribe({
      error: () => {},
    });

    const req = httpTestingController.expectOne('/api/test');
    req.flush({ message: 'Service unavailable' }, { status: 503, statusText: 'Service Unavailable' });

    expect(snackBar.open).toHaveBeenCalledWith(
      'Service temporarily unavailable. Please try again later.',
      'Dismiss',
      expect.objectContaining({ panelClass: ['snackbar-error'] })
    );
  });

  it('should extract error message from error.error.message', () => {
    httpClient.get('/api/test').subscribe({
      error: () => {},
    });

    const req = httpTestingController.expectOne('/api/test');
    req.flush({ message: 'Custom error message' }, { status: 400, statusText: 'Bad Request' });

    expect(snackBar.open).toHaveBeenCalledWith(
      'Custom error message',
      'Dismiss',
      expect.any(Object)
    );
  });

  it('should extract error message from error.error.error', () => {
    httpClient.get('/api/test').subscribe({
      error: () => {},
    });

    const req = httpTestingController.expectOne('/api/test');
    req.flush({ error: 'Alternative error format' }, { status: 400, statusText: 'Bad Request' });

    expect(snackBar.open).toHaveBeenCalledWith(
      'Alternative error format',
      'Dismiss',
      expect.any(Object)
    );
  });
});