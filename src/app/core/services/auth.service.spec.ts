import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';
import type { AuthResponseDto, MeDto, UserDto } from '../api/dto';

const userDto = (over: Partial<UserDto> = {}): UserDto => ({
  id: 'u1',
  email: 'priya@episup.edu',
  firstName: 'Priya',
  lastName: 'Sharma',
  role: 'student',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  ...over,
});

const authBody = (over: Partial<AuthResponseDto> = {}): AuthResponseDto => ({
  user: userDto(),
  accessToken: 'access-1',
  expiresIn: 900,
  clubRoles: {},
  ...over,
});

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  let navigate: jest.Mock;

  beforeEach(() => {
    navigate = jest.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: Router, useValue: { navigate } }],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    jest.restoreAllMocks();
  });

  it('starts with no user and no token, and does not sign anyone in when storage is empty', () => {
    localStorage.clear();
    expect(service.currentUser()).toBeNull();
    expect(service.accessToken()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('does not restore a session from a stored user', () => {
    localStorage.setItem('cc_user', JSON.stringify(userDto()));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: Router, useValue: { navigate } }],
    });
    expect(TestBed.inject(AuthService).currentUser()).toBeNull();
    localStorage.clear();
  });

  it('bootstrap() calls POST /api/auth/refresh then GET /api/auth/me and populates the user', async () => {
    const done = service.bootstrap();

    const refresh = http.expectOne('/api/auth/refresh');
    expect(refresh.request.method).toBe('POST');
    expect(refresh.request.withCredentials).toBe(true);
    refresh.flush(authBody());
    await new Promise<void>(r => setTimeout(r));

    const me = http.expectOne('/api/auth/me');
    expect(me.request.method).toBe('GET');
    const body: MeDto = { user: userDto(), clubRoles: { c1: 'president' } };
    me.flush(body);
    await done;

    expect(service.currentUser()?.email).toBe('priya@episup.edu');
    expect(service.currentUser()?.createdAt).toBeInstanceOf(Date);
    expect(service.clubRoles()).toEqual({ c1: 'president' });
    expect(service.isAuthenticated()).toBe(true);
  });

  it('bootstrap() leaves the user null when refresh returns 401', async () => {
    const done = service.bootstrap();
    http.expectOne('/api/auth/refresh').flush({ code: 'INVALID_REFRESH_TOKEN', message: 'x' }, { status: 401, statusText: 'Unauthorized' });
    await done;

    http.expectNone('/api/auth/me');
    expect(service.currentUser()).toBeNull();
    expect(service.accessToken()).toBeNull();
  });

  it('login() posts the credentials and stores the access token only in memory, never in localStorage', async () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem');
    const promise = service.login({ email: 'priya@episup.edu', password: 'Secret123!', rememberMe: true });

    const req = http.expectOne('/api/auth/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'priya@episup.edu', password: 'Secret123!', rememberMe: true });
    req.flush(authBody());
    const user = await promise;

    expect(user.email).toBe('priya@episup.edu');
    expect(service.accessToken()).toBe('access-1');
    expect(setItem).not.toHaveBeenCalled();
    expect(JSON.stringify({ ...localStorage })).not.toContain('access-1');
    expect(JSON.stringify({ ...sessionStorage })).not.toContain('access-1');
  });

  it('login() with a wrong password rejects and leaves the user signed out', async () => {
    const promise = service.login({ email: 'nobody@episup.edu', password: 'wrong' });
    http.expectOne('/api/auth/login').flush({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' }, { status: 401, statusText: 'Unauthorized' });

    await expect(promise).rejects.toBeDefined();
    expect(service.currentUser()).toBeNull();
    expect(service.error()).toBe('Invalid email or password');
  });

  it('register() never sends a role', async () => {
    const promise = service.register({
      email: 'new@episup.edu', password: 'Secret123!', firstName: 'N', lastName: 'U', role: 'admin',
    });
    const req = http.expectOne('/api/auth/register');
    expect(req.request.body).not.toHaveProperty('role');
    req.flush(authBody());
    await promise;
  });

  it('logout() calls POST /api/auth/logout and clears the user even if the call fails', async () => {
    const login = service.login({ email: 'a@b.c', password: 'x' });
    http.expectOne('/api/auth/login').flush(authBody({ clubRoles: { c1: 'officer' } }));
    await login;

    const out = service.logout();
    const req = http.expectOne('/api/auth/logout');
    expect(req.request.method).toBe('POST');
    req.flush(null, { status: 500, statusText: 'Server Error' });
    await out;

    expect(service.currentUser()).toBeNull();
    expect(service.accessToken()).toBeNull();
    expect(service.clubRoles()).toEqual({});
    expect(navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  it('refreshToken() shares one request between concurrent callers', async () => {
    const a = service.refreshToken();
    const b = service.refreshToken();

    http.expectOne('/api/auth/refresh').flush(authBody({ accessToken: 'access-2' }));
    await expect(Promise.all([a, b])).resolves.toEqual(['access-2', 'access-2']);
    expect(service.accessToken()).toBe('access-2');
  });

  it('refreshToken() returns null and signs out when the refresh is rejected', async () => {
    const login = service.login({ email: 'a@b.c', password: 'x' });
    http.expectOne('/api/auth/login').flush(authBody());
    await login;

    const promise = service.refreshToken();
    http.expectOne('/api/auth/refresh').flush({ code: 'TOKEN_REUSED', message: 'x' }, { status: 401, statusText: 'Unauthorized' });

    await expect(promise).resolves.toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('treats the token as expired once expiresIn has elapsed', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const login = service.login({ email: 'a@b.c', password: 'x' });
    http.expectOne('/api/auth/login').flush(authBody({ expiresIn: 900 }));
    await login;

    expect(service.isTokenExpired()).toBe(false);
    now.mockReturnValue(1_000_000 + 900_000);
    expect(service.isTokenExpired()).toBe(true);
  });

  it('isClubAdmin() is derived from officer/president memberships, not from a stored role', async () => {
    const login = service.login({ email: 'a@b.c', password: 'x' });
    http.expectOne('/api/auth/login').flush(authBody({ clubRoles: { c1: 'member' } }));
    await login;
    expect(service.isClubAdmin()).toBe(false);

    service.clubRoles.set({ c1: 'member', c2: 'president' });
    expect(service.isClubAdmin()).toBe(true);
    expect(service.canManageClub('c2')).toBe(true);
    expect(service.canManageClub('c1')).toBe(false);
  });

  it('changePassword() signs out locally after the server revokes every session', async () => {
    const login = service.login({ email: 'a@b.c', password: 'x' });
    http.expectOne('/api/auth/login').flush(authBody());
    await login;

    const promise = service.changePassword('old', 'NewSecret123!');
    const req = http.expectOne('/api/auth/password');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ currentPassword: 'old', newPassword: 'NewSecret123!' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    await promise;

    expect(service.currentUser()).toBeNull();
  });

  it('changePassword() keeps the session when the current password is wrong', async () => {
    const login = service.login({ email: 'a@b.c', password: 'x' });
    http.expectOne('/api/auth/login').flush(authBody());
    await login;

    const promise = service.changePassword('bad', 'NewSecret123!');
    http.expectOne('/api/auth/password').flush({ code: 'INVALID_CURRENT_PASSWORD', message: 'no' }, { status: 400, statusText: 'Bad Request' });

    await expect(promise).rejects.toBeDefined();
    expect(service.isAuthenticated()).toBe(true);
  });

  it('deleteAccount() stays signed in when the server refuses with 409', async () => {
    const login = service.login({ email: 'a@b.c', password: 'x' });
    http.expectOne('/api/auth/login').flush(authBody());
    await login;

    const promise = service.deleteAccount();
    http.expectOne('/api/auth/account').flush({ code: 'SOLE_PRESIDENT', message: 'Sole president of: Chess' }, { status: 409, statusText: 'Conflict' });

    await expect(promise).rejects.toBeDefined();
    expect(service.isAuthenticated()).toBe(true);
  });

  it('updateProfile() sends the change and adopts the returned user', async () => {
    const login = service.login({ email: 'a@b.c', password: 'x' });
    http.expectOne('/api/auth/login').flush(authBody());
    await login;

    const promise = service.updateProfile({ firstName: 'Priyanka' });
    const req = http.expectOne('/api/auth/profile');
    expect(req.request.method).toBe('PATCH');
    req.flush({ user: userDto({ firstName: 'Priyanka' }), clubRoles: {} } satisfies MeDto);
    await promise;

    expect(service.currentUser()?.firstName).toBe('Priyanka');
  });
});
