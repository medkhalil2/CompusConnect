import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { AdminService } from './admin.service';

const page = (data: unknown[]) => ({ data, total: data.length, page: 1, limit: 10, totalPages: 1 });
const ts = '2026-01-01T00:00:00.000Z';

describe('AdminService', () => {
  let service: AdminService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: Router, useValue: { navigate: jest.fn() } }],
    });
    service = TestBed.inject(AdminService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('getStats returns the server payload as is', async () => {
    const result = service.getStats();
    const req = http.expectOne('/api/admin/stats');
    expect(req.request.method).toBe('GET');
    req.flush({ users: 3 });
    expect(await result).toEqual({ users: 3 });
  });

  it('pending clubs, audit and users page with the defaults and map their dates', async () => {
    const clubs = service.getPendingClubs();
    let req = http.expectOne(r => r.url === '/api/admin/clubs/pending');
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('limit')).toBe('10');
    req.flush(page([{ id: 'c1', createdAt: ts, updatedAt: ts }]));
    expect((await clubs).data[0].createdAt).toBeInstanceOf(Date);

    const audit = service.getAudit();
    req = http.expectOne(r => r.url === '/api/admin/audit');
    expect(req.request.params.get('limit')).toBe('8');
    req.flush(page([{ id: 'a1', timestamp: ts }]));
    expect((await audit).data).toHaveLength(1);

    const users = service.getUsers(2, 5);
    req = http.expectOne(r => r.url === '/api/admin/users');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('limit')).toBe('5');
    req.flush(page([{ id: 'u1', email: 'a@b.c', firstName: 'A', lastName: 'B', role: 'student', createdAt: ts, updatedAt: ts }]));
    expect((await users).data[0].id).toBe('u1');
  });

  it('decideClub PATCHes the decision and reason to the escaped club id', async () => {
    const result = service.decideClub('c 1', 'rejected', 'too vague');
    const req = http.expectOne('/api/admin/clubs/c%201/approval');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ status: 'rejected', reason: 'too vague' });
    req.flush({ id: 'c 1', createdAt: ts, updatedAt: ts });
    expect((await result).id).toBe('c 1');
  });

  it('setUserRole PATCHes the role', async () => {
    const result = service.setUserRole('u1', 'admin');
    const req = http.expectOne('/api/admin/users/u1/role');
    expect(req.request.body).toEqual({ role: 'admin' });
    req.flush({ id: 'u1', email: 'a@b.c', firstName: 'A', lastName: 'B', role: 'admin', createdAt: ts, updatedAt: ts });
    expect((await result).role).toBe('admin');
  });

  it('setUserRole surfaces the server refusing to remove the last admin', async () => {
    const result = service.setUserRole('u1', 'student');
    http.expectOne('/api/admin/users/u1/role').flush({ code: 'LAST_ADMIN' }, { status: 409, statusText: 'Conflict' });
    await expect(result).rejects.toMatchObject({ status: 409 });
  });

  it('broadcast POSTs the announcement', async () => {
    const input = { title: 'T', content: 'C', type: 'emergency' as const };
    const result = service.broadcast(input);
    const req = http.expectOne('/api/admin/broadcast');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(input);
    req.flush({ id: 'n1', title: 'T', publishAt: ts, createdAt: ts, updatedAt: ts });
    expect((await result).id).toBe('n1');
  });

  it('exportCsv downloads the blob for the requested kind', async () => {
    const result = service.exportCsv('events');
    const req = http.expectOne('/api/admin/export/events.csv');
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['x']));
    expect(await result).toBeInstanceOf(Blob);
  });
});
