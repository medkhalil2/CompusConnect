import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { EventService } from './event.service';
import { AuthService } from './auth.service';
import { toUser } from '../api/mappers';
import type { EventDto, PaginatedDto, RegistrationDto, UserDto } from '../api/dto';

const tick = () => new Promise<void>(resolve => setTimeout(resolve, 0));

const userDto = (id: string): UserDto => ({
  id,
  email: `${id}@episup.edu`,
  firstName: 'Test',
  lastName: id,
  role: 'student',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

const eventDto = (over: Partial<EventDto> = {}): EventDto => ({
  id: 'e1',
  title: 'Hack Night',
  description: 'Build things',
  category: 'academic',
  status: 'published',
  startDate: '2099-03-01T10:00:00.000Z',
  endDate: '2099-03-01T12:00:00.000Z',
  location: 'Hall A',
  isOnline: false,
  maxCapacity: 50,
  currentRegistrations: 3,
  waitlistEnabled: true,
  tags: [],
  organizerId: 'u9',
  organizerName: 'Org',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

const regDto = (over: Partial<RegistrationDto> = {}): RegistrationDto => ({
  id: 'r1',
  eventId: 'e1',
  userId: 'u1',
  status: 'confirmed',
  ticketCode: 'TKT-1',
  registeredAt: '2026-02-01T00:00:00.000Z',
  ...over,
});

const page = <T>(data: T[], over: Partial<PaginatedDto<T>> = {}): PaginatedDto<T> => ({
  data,
  total: data.length,
  page: 1,
  limit: 12,
  totalPages: 1,
  ...over,
});

describe('EventService', () => {
  let service: EventService;
  let auth: AuthService;
  let http: HttpTestingController;

  const signIn = (id: string) => auth.currentUser.set(toUser(userDto(id)));

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigate: jest.fn() } },
      ],
    });
    service = TestBed.inject(EventService);
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    signIn('u1');
  });

  afterEach(() => http.verify());

  describe('getEvents', () => {
    it('issues GET /api/events with the filters as query params and maps the response', async () => {
      const result = service.getEvents({
        category: 'sports',
        search: 'run',
        clubId: 'c1',
        dateFrom: new Date('2099-01-01T00:00:00.000Z'),
        dateTo: new Date('2099-02-01T00:00:00.000Z'),
        page: 2,
        limit: 5,
        sortBy: 'title',
        sortOrder: 'desc',
      });

      const req = http.expectOne(r => r.url === '/api/events');
      expect(req.request.method).toBe('GET');
      expect(req.request.params.get('category')).toBe('sports');
      expect(req.request.params.get('search')).toBe('run');
      expect(req.request.params.get('clubId')).toBe('c1');
      expect(req.request.params.get('dateFrom')).toBe('2099-01-01T00:00:00.000Z');
      expect(req.request.params.get('dateTo')).toBe('2099-02-01T00:00:00.000Z');
      expect(req.request.params.get('page')).toBe('2');
      expect(req.request.params.get('limit')).toBe('5');
      expect(req.request.params.get('sortBy')).toBe('title');
      expect(req.request.params.get('sortOrder')).toBe('desc');
      req.flush(page([eventDto()], { page: 2, total: 11, totalPages: 3, limit: 5 }));

      const res = await result;
      expect(res.page).toBe(2);
      expect(res.totalPages).toBe(3);
      expect(res.data[0].startDate).toBeInstanceOf(Date);
      expect(service.events().map(e => e.id)).toEqual(['e1']);
    });
  });

  describe('getEvent', () => {
    it('returns null for a 404 instead of a different event', async () => {
      const first = service.getEvent('e1');
      http.expectOne('/api/events/e1').flush(eventDto());
      expect((await first)?.id).toBe('e1');

      const missing = service.getEvent('does-not-exist');
      http.expectOne('/api/events/does-not-exist').flush({ code: 'NOT_FOUND', message: 'nope' }, { status: 404, statusText: 'Not Found' });
      expect(await missing).toBeNull();
    });

    it('rejects on a server error rather than reporting the event as missing', async () => {
      const result = service.getEvent('e1');
      http.expectOne('/api/events/e1').flush({ code: 'X', message: 'boom' }, { status: 500, statusText: 'Server Error' });
      await expect(result).rejects.toBeDefined();
    });
  });

  describe('registerForEvent', () => {
    it('posts to /api/events/:id/register with no userId in the body', async () => {
      const result = service.registerForEvent('e1');

      const req = http.expectOne('/api/events/e1/register');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({});
      req.flush(regDto({ status: 'waitlisted', waitlistPosition: 2, ticketCode: undefined }));
      await tick();
      http.expectOne('/api/events/e1').flush(eventDto({ waitlistCount: 2 }));

      const reg = await result;
      expect(reg.status).toBe('waitlisted');
      expect(reg.waitlistPosition).toBe(2);
      expect(reg.registeredAt).toBeInstanceOf(Date);
    });

    it('keeps the confirmed ticket code and does not touch the cache when the server refuses', async () => {
      const ok = service.registerForEvent('e1');
      http.expectOne('/api/events/e1/register').flush(regDto());
      await tick();
      http.expectOne('/api/events/e1').flush(eventDto({ currentRegistrations: 4 }));
      expect((await ok).ticketCode).toBe('TKT-1');
      expect(service.getUserRegistration('e1')?.ticketCode).toBe('TKT-1');

      const full = service.registerForEvent('e2');
      http.expectOne('/api/events/e2/register').flush({ code: 'EVENT_FULL', message: 'full' }, { status: 409, statusText: 'Conflict' });
      await expect(full).rejects.toBeDefined();
      expect(service.isRegistered('e2')).toBe(false);
    });
  });

  describe('cancelRegistration', () => {
    it('deletes /api/events/:id/register and refreshes the cached event', async () => {
      const load = service.loadMyRegistrations();
      http.expectOne('/api/me/registrations').flush([regDto()]);
      await tick();
      http.expectOne('/api/events/e1').flush(eventDto({ currentRegistrations: 4 }));
      await load;
      expect(service.events().find(e => e.id === 'e1')?.currentRegistrations).toBe(4);

      const result = service.cancelRegistration('e1');
      const req = http.expectOne('/api/events/e1/register');
      expect(req.request.method).toBe('DELETE');
      req.flush(null, { status: 204, statusText: 'No Content' });
      await tick();
      http.expectOne('/api/events/e1').flush(eventDto({ currentRegistrations: 3 }));
      await result;

      expect(service.events().find(e => e.id === 'e1')?.currentRegistrations).toBe(3);
      expect(service.isRegistered('e1')).toBe(false);
      expect(service.myRegistrations()).toEqual([]);
    });
  });

  describe('myRegistrations', () => {
    it('follows AuthService.currentUser, returning empty when signed out', async () => {
      const load = service.loadMyRegistrations();
      http.expectOne('/api/me/registrations').flush([regDto()]);
      await tick();
      http.expectOne('/api/events/e1').flush(eventDto());
      await load;
      expect(service.myRegistrations().map(e => e.id)).toEqual(['e1']);

      auth.currentUser.set(null);
      expect(service.myRegistrations()).toEqual([]);
      expect(service.events()).toEqual([]);
      TestBed.flushEffects();

      signIn('u2');
      expect(service.myRegistrations()).toEqual([]);
      expect(service.isRegistered('e1')).toBe(false);

      signIn('u1');
      expect(service.myRegistrations()).toEqual([]);
    });

    it('drops a response that lands after the user changed', async () => {
      const load = service.loadMyRegistrations();
      const req = http.expectOne('/api/me/registrations');
      signIn('u2');
      req.flush([]);
      await load;
      expect(service.myRegistrations()).toEqual([]);
    });
  });

  describe('my organized events and club events', () => {
    it('getMyOrganizedEvents takes no user id and reads /api/events/mine', async () => {
      const result = service.getMyOrganizedEvents();
      const req = http.expectOne(r => r.url === '/api/events/mine');
      expect(req.request.params.has('userId')).toBe(false);
      req.flush(page([eventDto({ id: 'm1' })]));
      expect((await result).map(e => e.id)).toEqual(['m1']);
    });

    it('getClubEvents reads /api/clubs/:id/events', async () => {
      const result = service.getClubEvents('c1');
      http.expectOne(r => r.url === '/api/clubs/c1/events').flush(page([eventDto({ clubId: 'c1' })]));
      expect((await result)[0].clubId).toBe('c1');
    });
  });

  describe('writes', () => {
    it('createEvent serializes dates as ISO strings', async () => {
      const result = service.createEvent({
        ...(await mapped()),
        startDate: new Date('2099-05-01T09:00:00.000Z'),
        endDate: new Date('2099-05-01T11:00:00.000Z'),
      });
      const req = http.expectOne('/api/events');
      expect(req.request.method).toBe('POST');
      expect(req.request.body.startDate).toBe('2099-05-01T09:00:00.000Z');
      expect(req.request.body.endDate).toBe('2099-05-01T11:00:00.000Z');
      req.flush(eventDto({ id: 'new' }));
      expect((await result).id).toBe('new');
    });

    it('updateEvent sends null to clear a capacity, and deleteEvent drops the cached copy', async () => {
      const update = service.updateEvent('e1', { maxCapacity: undefined });
      const req = http.expectOne('/api/events/e1');
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ maxCapacity: null });
      req.flush(eventDto({ maxCapacity: null }));
      expect((await update).maxCapacity).toBeUndefined();
      expect(service.events()).toHaveLength(1);

      const del = service.deleteEvent('e1');
      const delReq = http.expectOne('/api/events/e1');
      expect(delReq.request.method).toBe('DELETE');
      delReq.flush(null, { status: 204, statusText: 'No Content' });
      await del;
      expect(service.events()).toEqual([]);
    });

    it('checkIn names the attendee in the body and nothing else', async () => {
      const result = service.checkIn('e1', 'attendee-7');
      const req = http.expectOne('/api/events/e1/check-in');
      expect(req.request.body).toEqual({ userId: 'attendee-7' });
      req.flush(regDto({ userId: 'attendee-7', checkedInAt: '2099-03-01T10:05:00.000Z' }));
      expect((await result).checkedInAt).toBeInstanceOf(Date);
    });
  });

  async function mapped() {
    const fetched = service.getEvent('seed');
    http.expectOne('/api/events/seed').flush(eventDto({ id: 'seed' }));
    const { id: _id, currentRegistrations: _c, createdAt: _ca, updatedAt: _ua, ...rest } = (await fetched)!;
    return rest;
  }

  describe('static helpers', () => {
    it('labels and colors categories and statuses', () => {
      expect(EventService.getCategoryLabel('career')).toBe('Career');
      expect(EventService.getCategoryColor('sports')).toBe('#22c55e');
      expect(EventService.getStatusLabel('cancelled')).toBe('Cancelled');
    });
  });
});
