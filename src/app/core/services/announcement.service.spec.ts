import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { AnnouncementService } from './announcement.service';
import { AuthService } from './auth.service';
import { toUser } from '../api/mappers';
import type { AnnouncementDto, PaginatedDto } from '../api/dto';

const annDto = (over: Partial<AnnouncementDto> = {}): AnnouncementDto => ({
  id: 'a1',
  title: 'Hello',
  content: 'World',
  type: 'global',
  priority: 'normal',
  authorId: 'u9',
  authorName: 'Admin',
  authorRole: 'admin',
  isPinned: false,
  publishAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

const page = (data: AnnouncementDto[]): PaginatedDto<AnnouncementDto> => ({ data, total: data.length, page: 1, limit: 10, totalPages: 1 });

describe('AnnouncementService', () => {
  let service: AnnouncementService;
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: Router, useValue: { navigate: jest.fn() } }],
    });
    service = TestBed.inject(AnnouncementService);
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    auth.currentUser.set(toUser({
      id: 'u1', email: 'a@b.c', firstName: 'A', lastName: 'B', role: 'student',
      createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    }));
  });

  afterEach(() => http.verify());

  it('getAnnouncements sends the filters, maps dates once and caches the page', async () => {
    const result = service.getAnnouncements({ type: 'club', clubId: 'c1', isPinned: true, page: 2, limit: 5 });
    const req = http.expectOne(r => r.url === '/api/announcements');
    expect(req.request.params.get('type')).toBe('club');
    expect(req.request.params.get('clubId')).toBe('c1');
    expect(req.request.params.get('isPinned')).toBe('true');
    expect(req.request.params.get('page')).toBe('2');
    req.flush(page([annDto({ isPinned: true, expireAt: '2099-01-01T00:00:00.000Z' })]));

    const res = await result;
    expect(res.data[0].publishAt).toBeInstanceOf(Date);
    expect(res.data[0].expireAt).toBeInstanceOf(Date);
    expect(service.pinnedAnnouncements().map(a => a.id)).toEqual(['a1']);
    expect(service.recentAnnouncements().map(a => a.id)).toEqual(['a1']);
  });

  it('getAnnouncement returns null for a 404', async () => {
    const result = service.getAnnouncement('nope');
    http.expectOne('/api/announcements/nope').flush({ code: 'NOT_FOUND', message: 'x' }, { status: 404, statusText: 'Not Found' });
    expect(await result).toBeNull();
  });

  it('getClubAnnouncements reads /api/clubs/:id/announcements', async () => {
    const result = service.getClubAnnouncements('c1');
    http.expectOne(r => r.url === '/api/clubs/c1/announcements').flush(page([annDto({ clubId: 'c1' })]));
    expect((await result)[0].clubId).toBe('c1');
  });

  it('createAnnouncement posts ISO dates; updateAnnouncement sends null to clear an expiry; delete removes it', async () => {
    const created = service.createAnnouncement({
      title: 'T', content: 'C', type: 'global', priority: 'normal', isPinned: false,
      publishAt: new Date('2099-01-01T00:00:00.000Z'), expireAt: new Date('2099-02-01T00:00:00.000Z'),
    });
    const post = http.expectOne('/api/announcements');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({
      title: 'T', content: 'C', type: 'global', priority: 'normal', isPinned: false,
      publishAt: '2099-01-01T00:00:00.000Z', expireAt: '2099-02-01T00:00:00.000Z',
    });
    post.flush(annDto({ id: 'new' }));
    expect((await created).id).toBe('new');

    const updated = service.updateAnnouncement('new', { expireAt: undefined, isPinned: true });
    const patch = http.expectOne('/api/announcements/new');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ expireAt: null, isPinned: true });
    patch.flush(annDto({ id: 'new', isPinned: true }));
    expect((await updated).expireAt).toBeUndefined();

    const removed = service.deleteAnnouncement('new');
    http.expectOne('/api/announcements/new').flush(null, { status: 204, statusText: 'No Content' });
    await removed;
    expect(service.announcements()).toEqual([]);
  });

  it('does not show one user the previous user\'s cached announcements', async () => {
    const result = service.getAnnouncements();
    http.expectOne(r => r.url === '/api/announcements').flush(page([annDto()]));
    await result;
    expect(service.announcements()).toHaveLength(1);
    auth.currentUser.set(null);
    expect(service.announcements()).toEqual([]);
  });
});
