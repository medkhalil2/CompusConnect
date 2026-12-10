import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { LoadingInterceptor } from './loading.interceptor';
import { LoadingService } from '../services/loading.service';
import { HTTP_INTERCEPTORS, HttpClient } from '@angular/common/http';
import { fakeAsync, tick } from '@angular/core/testing';

describe('LoadingInterceptor', () => {
  let httpClient: HttpClient;
  let httpTestingController: HttpTestingController;
  let loadingService: LoadingService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        LoadingService,
        { provide: HTTP_INTERCEPTORS, useClass: LoadingInterceptor, multi: true },
      ],
    });

    httpClient = TestBed.inject(HttpClient);
    httpTestingController = TestBed.inject(HttpTestingController);
    loadingService = TestBed.inject(LoadingService);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('should show and hide loading for regular requests', fakeAsync(() => {
    httpClient.get('/api/test').subscribe();

    // Should show loading after 200ms delay
    tick(200);
    expect(loadingService.loading()).toBe(true);

    const req = httpTestingController.expectOne('/api/test');
    req.flush({ data: 'test' });

    expect(loadingService.loading()).toBe(false);
  }));

  it('should not show loading for requests with X-Silent-Loading header', fakeAsync(() => {
    httpClient.get('/api/test', { headers: { 'X-Silent-Loading': 'true' } }).subscribe();

    tick(200);
    expect(loadingService.loading()).toBe(false);

    const req = httpTestingController.expectOne('/api/test');
    req.flush({ data: 'test' });

    expect(loadingService.loading()).toBe(false);
  }));

  it('should handle multiple concurrent requests', fakeAsync(() => {
    httpClient.get('/api/test1').subscribe();
    httpClient.get('/api/test2').subscribe();

    tick(200);
    expect(loadingService.loading()).toBe(true);

    const req1 = httpTestingController.expectOne('/api/test1');
    req1.flush({ data: 'test1' });

    // Still loading because second request is pending
    expect(loadingService.loading()).toBe(true);

    const req2 = httpTestingController.expectOne('/api/test2');
    req2.flush({ data: 'test2' });

    expect(loadingService.loading()).toBe(false);
  }));

  it('should hide loading on error', fakeAsync(() => {
    httpClient.get('/api/test').subscribe({
      error: () => {},
    });

    tick(200);
    expect(loadingService.loading()).toBe(true);

    const req = httpTestingController.expectOne('/api/test');
    req.flush({ message: 'Error' }, { status: 500, statusText: 'Internal Server Error' });

    expect(loadingService.loading()).toBe(false);
  }));

  it('should handle POST requests', fakeAsync(() => {
    httpClient.post('/api/test', { data: 'test' }).subscribe();

    tick(200);
    expect(loadingService.loading()).toBe(true);

    const req = httpTestingController.expectOne('/api/test');
    req.flush({ success: true });

    expect(loadingService.loading()).toBe(false);
  }));

  it('should handle PUT requests', fakeAsync(() => {
    httpClient.put('/api/test/1', { data: 'test' }).subscribe();

    tick(200);
    expect(loadingService.loading()).toBe(true);

    const req = httpTestingController.expectOne('/api/test/1');
    req.flush({ success: true });

    expect(loadingService.loading()).toBe(false);
  }));

  it('should handle DELETE requests', fakeAsync(() => {
    httpClient.delete('/api/test/1').subscribe();

    tick(200);
    expect(loadingService.loading()).toBe(true);

    const req = httpTestingController.expectOne('/api/test/1');
    req.flush({ success: true });

    expect(loadingService.loading()).toBe(false);
  }));
});