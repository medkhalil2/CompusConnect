import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { ClubService } from './club.service';
import { AuthService } from './auth.service';
import { toUser } from '../api/mappers';
import type { ClubDto, ClubMemberDto, MembershipDto, PaginatedDto, UserDto } from '../api/dto';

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

const clubDto = (over: Partial<ClubDto> = {}): ClubDto => ({
  id: 'c1',
  name: 'Robotics',
  description: 'Robots',
  category: 'tech',
  tags: [],
  presidentId: 'u9',
  presidentName: 'Pres',
  memberCount: 10,
  isPublic: true,
  requiresApproval: false,
  approvalStatus: 'approved',
  createdBy: 'u9',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

const memDto = (over: Partial<MembershipDto> = {}): MembershipDto => ({
  id: 'm1',
  clubId: 'c1',
  userId: 'u1',
  role: 'member',
  status: 'active',
  joinedAt: '2026-02-01T00:00:00.000Z',
  ...over,
});

const page = <T>(data: T[]): PaginatedDto<T> => ({ data, total: data.length, page: 1, limit: 12, totalPages: 1 });

describe('ClubService', () => {
  let service: ClubService;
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
    service = TestBed.inject(ClubService);
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    signIn('u1');
  });

  afterEach(() => http.verify());

  describe('getClubs', () => {
    it('sends the filters the server supports and maps the page', async () => {
      const result = service.getClubs({ search: 'rob', category: 'tech', page: 2, limit: 6 });
      const req = http.expectOne(r => r.url === '/api/clubs');
      expect(req.request.params.get('search')).toBe('rob');
      expect(req.request.params.get('category')).toBe('tech');
      expect(req.request.params.get('page')).toBe('2');
      expect(req.request.params.get('limit')).toBe('6');
      req.flush(page([clubDto()]));
      const res = await result;
      expect(res.data[0].createdAt).toBeInstanceOf(Date);
      expect(service.clubs().map(c => c.id)).toEqual(['c1']);
    });

    it('orders the returned page by member count when asked', async () => {
      const result = service.getClubs({ sortBy: 'members', sortOrder: 'desc' });
      http.expectOne(r => r.url === '/api/clubs').flush(
        page([clubDto({ id: 'a', memberCount: 1 }), clubDto({ id: 'b', memberCount: 9 })]),
      );
      expect((await result).data.map(c => c.id)).toEqual(['b', 'a']);
    });
  });

  describe('getClub', () => {
    it("knows a pending request from the server's answer, so it survives a reload", async () => {
      const first = service.getClub('c1');
      http.expectOne('/api/clubs/c1').flush(clubDto({ requiresApproval: true, isJoined: false, myMembershipStatus: 'pending' }));
      expect((await first)?.myMembershipStatus).toBe('pending');
      // No join happened in this session: the state comes only from the server.
      expect(service.isPending('c1')).toBe(true);
      expect(service.isMember('c1')).toBe(false);
    });

    it('returns null for a 404 instead of a different club', async () => {
      const first = service.getClub('c1');
      http.expectOne('/api/clubs/c1').flush(clubDto());
      expect((await first)?.id).toBe('c1');

      const missing = service.getClub('nope');
      http.expectOne('/api/clubs/nope').flush({ code: 'NOT_FOUND', message: 'x' }, { status: 404, statusText: 'Not Found' });
      expect(await missing).toBeNull();
    });
  });

  describe('joinClub', () => {
    it('posts to /api/clubs/:id/join and reflects the returned membership status', async () => {
      const result = service.joinClub('c1');
      const req = http.expectOne('/api/clubs/c1/join');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({});
      req.flush(memDto({ status: 'pending' }));
      await tick();
      http.expectOne('/api/clubs/c1').flush(clubDto({ memberCount: 10, myMembershipStatus: 'pending' }));

      expect((await result).status).toBe('pending');
      expect(service.isPending('c1')).toBe(true);
      expect(service.isMember('c1')).toBe(false);
      expect(service.myMemberships()).toEqual([]);
    });

    it('keeps the status the join returned when the follow-up read fails', async () => {
      const load = service.getClub('c1');
      http.expectOne('/api/clubs/c1').flush(clubDto({ requiresApproval: true }));
      await load;

      const result = service.joinClub('c1');
      http.expectOne('/api/clubs/c1/join').flush(memDto({ status: 'pending' }));
      await tick();
      http.expectOne('/api/clubs/c1').flush({ message: 'down' }, { status: 503, statusText: 'Unavailable' });
      await result;

      expect(service.isPending('c1')).toBe(true);
      expect(service.clubs()[0]).toMatchObject({ isJoined: false, myMembershipStatus: 'pending' });
    });

    it('treats an active membership as joined and refreshes the member count', async () => {
      const result = service.joinClub('c1');
      http.expectOne('/api/clubs/c1/join').flush(memDto({ status: 'active' }));
      await tick();
      http.expectOne('/api/clubs/c1').flush(clubDto({ memberCount: 11, isJoined: true, myRole: 'member' }));
      await tick();
      http.expectOne('/api/me/clubs').flush([clubDto({ memberCount: 11, isJoined: true })]);

      expect((await result).status).toBe('active');
      expect(service.isMember('c1')).toBe(true);
      expect(service.clubs().find(c => c.id === 'c1')?.memberCount).toBe(11);
    });

    it('does not report a join when the server refuses', async () => {
      const result = service.joinClub('c1');
      http.expectOne('/api/clubs/c1/join').flush({ code: 'ALREADY_MEMBER', message: 'x' }, { status: 409, statusText: 'Conflict' });
      await expect(result).rejects.toBeDefined();
      expect(service.isMember('c1')).toBe(false);
      expect(service.isPending('c1')).toBe(false);
    });
  });

  describe('leaveClub', () => {
    it('deletes /api/clubs/:id/join and drops the club from my clubs', async () => {
      const load = service.getMyClubs();
      http.expectOne('/api/me/clubs').flush([clubDto()]);
      await load;
      expect(service.myMemberships()).toHaveLength(1);

      const result = service.leaveClub('c1');
      const req = http.expectOne('/api/clubs/c1/join');
      expect(req.request.method).toBe('DELETE');
      req.flush(null, { status: 204, statusText: 'No Content' });
      await tick();
      http.expectOne('/api/clubs/c1').flush(clubDto({ memberCount: 9 }));
      await result;

      expect(service.myMemberships()).toEqual([]);
      expect(service.isMember('c1')).toBe(false);
    });
  });

  describe('my clubs follow the signed-in user', () => {
    it('getMyClubs takes no user id, and another user never sees the previous list', async () => {
      const load = service.getMyClubs();
      http.expectOne('/api/me/clubs').flush([clubDto()]);
      expect((await load).map(c => c.id)).toEqual(['c1']);
      expect(service.myMemberships()).toHaveLength(1);

      auth.currentUser.set(null);
      expect(service.myMemberships()).toEqual([]);
      expect(service.clubs()).toEqual([]);

      signIn('u2');
      expect(service.myMemberships()).toEqual([]);
    });
  });

  describe('members', () => {
    it('getClubMembers and getPendingMembers read the plain-array endpoints, names included', async () => {
      const row = (over: Partial<ClubMemberDto> = {}): ClubMemberDto => ({ ...memDto(), userName: 'Ada Lovelace', ...over });
      const members = service.getClubMembers('c1');
      http.expectOne('/api/clubs/c1/members').flush([row()]);
      const [member] = await members;
      expect(member.joinedAt).toBeInstanceOf(Date);
      expect(member.userName).toBe('Ada Lovelace');

      const pending = service.getPendingMembers('c1');
      http.expectOne('/api/clubs/c1/members/pending').flush([row({ status: 'pending', userName: 'Alan Turing' })]);
      expect(await pending).toMatchObject([{ status: 'pending', userName: 'Alan Turing' }]);
    });

    it('approveMember and rejectMember patch the membership status, then refresh the club', async () => {
      const approve = service.approveMember('c1', 'm5');
      const a = http.expectOne('/api/clubs/c1/members/m5');
      expect(a.request.method).toBe('PATCH');
      expect(a.request.body).toEqual({ status: 'active' });
      a.flush(memDto({ id: 'm5', status: 'active' }));
      await tick();
      http.expectOne('/api/clubs/c1').flush(clubDto({ memberCount: 11 }));
      await approve;

      const reject = service.rejectMember('c1', 'm6');
      const r = http.expectOne('/api/clubs/c1/members/m6');
      expect(r.request.body).toEqual({ status: 'rejected' });
      r.flush(memDto({ id: 'm6', status: 'rejected' }));
      await tick();
      http.expectOne('/api/clubs/c1').flush(clubDto({ memberCount: 11 }));
      await reject;
    });
  });

  describe('writes', () => {
    it('createClub posts and caches; updateClub patches; deleteClub removes', async () => {
      const created = service.createClub({
        name: 'New',
        description: 'd',
        category: 'tech',
        tags: [],
        isPublic: true,
        requiresApproval: false,
      });
      const req = http.expectOne('/api/clubs');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ name: 'New', description: 'd', category: 'tech', tags: [], isPublic: true, requiresApproval: false });
      req.flush(clubDto({ id: 'new', name: 'New', approvalStatus: 'pending', createdBy: 'u1' }));
      expect((await created).id).toBe('new');

      const updated = service.updateClub('new', { name: 'Newer' });
      const patch = http.expectOne('/api/clubs/new');
      expect(patch.request.method).toBe('PATCH');
      expect(patch.request.body).toEqual({ name: 'Newer' });
      patch.flush(clubDto({ id: 'new', name: 'Newer' }));
      expect((await updated).name).toBe('Newer');
      expect(service.clubs().find(c => c.id === 'new')?.name).toBe('Newer');

      const removed = service.deleteClub('new');
      http.expectOne('/api/clubs/new').flush(null, { status: 204, statusText: 'No Content' });
      await removed;
      expect(service.clubs()).toEqual([]);
    });
  });
});
