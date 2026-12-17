import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApiClient } from './api-client.service';

describe('ApiClient', () => {
  let api: ApiClient;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ApiClient);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('prefixes the path with /api and sends withCredentials', () => {
    api.get('/events').subscribe();
    const req = http.expectOne('/api/events');
    expect(req.request.withCredentials).toBe(true);
    req.flush({});
    api.post('/x', { a: 1 }).subscribe();
    const p = http.expectOne('/api/x');
    expect(p.request.method).toBe('POST');
    expect(p.request.withCredentials).toBe(true);
    expect(p.request.body).toEqual({ a: 1 });
    p.flush({});
    api.patch('/x', {}).subscribe();
    expect(http.expectOne('/api/x').request.method).toBe('PATCH');
    api.del('/x').subscribe();
    const d = http.expectOne('/api/x');
    expect(d.request.method).toBe('DELETE');
    expect(d.request.withCredentials).toBe(true);
  });

  it('serializes params, omitting undefined and null values', () => {
    api.get('/events', { page: 2, search: 'ai', open: false, a: undefined, b: null }).subscribe();
    const req = http.expectOne((r) => r.url === '/api/events');
    expect(req.request.params.keys().sort()).toEqual(['open', 'page', 'search']);
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('open')).toBe('false');
    req.flush({});
  });

  it('drops a param whose value is an empty string', () => {
    api.get('/events', { search: '', q: 'x' }).subscribe();
    const req = http.expectOne((r) => r.url === '/api/events');
    expect(req.request.params.has('search')).toBe(false);
    expect(req.request.params.get('q')).toBe('x');
    req.flush({});
  });
});
