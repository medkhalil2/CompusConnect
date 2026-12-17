import { TestBed } from '@angular/core/testing';
import { Router, RouterStateSnapshot, ActivatedRouteSnapshot, convertToParamMap } from '@angular/router';
import { signal } from '@angular/core';
import { authGuard, roleGuard, clubManagerGuard, contentCreatorGuard } from './auth.guard';
import { guestGuard } from './guest.guard';
import { AuthService } from '../services/auth.service';
import { ClubService } from '../services/club.service';
import { Club, UserRole } from '../models';

describe('auth guards', () => {
  let navigate: jest.Mock;
  let isAuthenticated: ReturnType<typeof signal<boolean>>;
  let role: ReturnType<typeof signal<UserRole | null>>;
  let clubRoles: Record<string, string>;
  let expired: boolean;
  let refreshToken: jest.Mock;
  let getClub: jest.Mock;

  const route = {} as ActivatedRouteSnapshot;
  const stateFor = (url: string) => ({ url }) as RouterStateSnapshot;

  beforeEach(() => {
    navigate = jest.fn();
    isAuthenticated = signal(false);
    role = signal<UserRole | null>(null);
    clubRoles = {};
    expired = false;
    refreshToken = jest.fn().mockResolvedValue('fresh');
    getClub = jest.fn();

    const hasRole = (roles: UserRole | UserRole[]) => {
      const current = role();
      if (!current) return false;
      return (Array.isArray(roles) ? roles : [roles]).includes(current);
    };

    const auth = {
      isAuthenticated,
      userRole: role,
      hasRole,
      isTokenExpired: () => expired,
      refreshToken,
      isClubAdmin: () => Object.values(clubRoles).some(r => r !== 'member'),
      isAdmin: () => role() === 'admin',
      clubRoles: () => clubRoles,
      currentUser: () => ({ id: 'u1' }),
      // The real rule, so these cases pin the server's assertCanManage rather than a copy of it.
      canEditClub: (club: Club) => AuthService.prototype.canEditClub.call(auth as unknown as AuthService, club),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { navigate } },
        { provide: AuthService, useValue: auth },
        { provide: ClubService, useValue: { getClub } },
      ],
    });
  });

  const runAuthGuard = (url = '/dashboard') =>
    TestBed.runInInjectionContext(() => authGuard(route, stateFor(url)));

  const runRoleGuard = (roles: UserRole[], url = '/admin') =>
    TestBed.runInInjectionContext(() => roleGuard(...roles)(route, stateFor(url)));

  describe('authGuard', () => {
    it('allows a signed-in user through', () => {
      isAuthenticated.set(true);
      expect(runAuthGuard()).toBe(true);
      expect(navigate).not.toHaveBeenCalled();
    });

    it('redirects to /auth/login when there is no user', () => {
      expect(runAuthGuard('/events/evt-1')).toBe(false);
      expect(navigate).toHaveBeenCalledWith(['/auth/login'], {
        queryParams: { returnUrl: '/events/evt-1' },
      });
    });

    it('refreshes an expired token before letting the user through', async () => {
      isAuthenticated.set(true);
      expired = true;
      await expect(runAuthGuard()).resolves.toBe(true);
      expect(refreshToken).toHaveBeenCalledTimes(1);
    });

    it('redirects to login when an expired token cannot be refreshed', async () => {
      isAuthenticated.set(true);
      expired = true;
      refreshToken.mockImplementation(async () => {
        isAuthenticated.set(false);
        return null;
      });
      await expect(runAuthGuard('/events')).resolves.toBe(false);
      expect(navigate).toHaveBeenCalledWith(['/auth/login'], { queryParams: { returnUrl: '/events' } });
    });
  });

  describe('guestGuard', () => {
    const runGuest = () => TestBed.runInInjectionContext(() => guestGuard(route, stateFor('/auth/login')));

    it('redirects an authenticated user away from /auth/login', () => {
      isAuthenticated.set(true);
      expect(runGuest()).toBe(false);
      expect(navigate).toHaveBeenCalledWith(['/dashboard']);
    });

    it('lets an anonymous visitor reach the login page', () => {
      expect(runGuest()).toBe(true);
      expect(navigate).not.toHaveBeenCalled();
    });
  });

  describe('roleGuard', () => {
    it('allows a user holding the required role', () => {
      isAuthenticated.set(true);
      role.set('admin');
      expect(runRoleGuard(['admin'])).toBe(true);
      expect(navigate).not.toHaveBeenCalled();
    });

    it('sends a signed-in user without the role to the dashboard', () => {
      isAuthenticated.set(true);
      role.set('student');
      expect(runRoleGuard(['admin'])).toBe(false);
      expect(navigate).toHaveBeenCalledWith(['/dashboard']);
    });

    it('sends an anonymous visitor to login, not the dashboard', () => {
      expect(runRoleGuard(['admin'])).toBe(false);
      expect(navigate).toHaveBeenCalledWith(['/auth/login'], {
        queryParams: { returnUrl: '/admin' },
      });
    });

    it('accepts any one of several allowed roles', () => {
      isAuthenticated.set(true);
      role.set('faculty');
      expect(runRoleGuard(['admin', 'faculty'])).toBe(true);
    });
  });

  describe('contentCreatorGuard (events and announcements)', () => {
    const run = () => TestBed.runInInjectionContext(() => contentCreatorGuard(route, stateFor('/events/new')));

    it('allows faculty and admin', () => {
      isAuthenticated.set(true);
      role.set('faculty');
      expect(run()).toBe(true);
    });

    it('allows a club officer who is a plain student', () => {
      isAuthenticated.set(true);
      role.set('student');
      clubRoles = { c1: 'officer' };
      expect(run()).toBe(true);
    });

    it('turns away a student who is only a club member', () => {
      isAuthenticated.set(true);
      role.set('student');
      clubRoles = { c1: 'member' };
      expect(run()).toBe(false);
      expect(navigate).toHaveBeenCalledWith(['/dashboard']);
    });
  });

  describe('clubManagerGuard', () => {
    const run = (id: string) =>
      TestBed.runInInjectionContext(() =>
        clubManagerGuard({ paramMap: convertToParamMap({ id }) } as ActivatedRouteSnapshot, stateFor(`/clubs/${id}/edit`)),
      );

    it('allows the club president', () => {
      isAuthenticated.set(true);
      role.set('student');
      clubRoles = { c1: 'president' };
      expect(run('c1')).toBe(true);
    });

    const club = (over: Partial<Club>) => ({ id: 'c1', approvalStatus: 'approved', createdBy: 'someone-else', ...over }) as Club;

    it('turns away an officer, who may manage members but not edit the club', async () => {
      isAuthenticated.set(true);
      role.set('student');
      clubRoles = { c1: 'officer' };
      getClub.mockResolvedValue(club({}));
      await expect(run('c1')).resolves.toBe(false);
      expect(navigate).toHaveBeenCalledWith(['/dashboard']);
    });

    it('allows an admin', () => {
      isAuthenticated.set(true);
      role.set('admin');
      expect(run('c1')).toBe(true);
    });

    it('turns away a president of a different club', async () => {
      isAuthenticated.set(true);
      role.set('student');
      clubRoles = { c2: 'president' };
      getClub.mockResolvedValue(club({}));
      await expect(run('c1')).resolves.toBe(false);
    });

    it('lets the creator of a club under review or rejected open its edit page, as the server does', async () => {
      isAuthenticated.set(true);
      role.set('student');
      for (const approvalStatus of ['pending', 'rejected'] as const) {
        getClub.mockResolvedValue(club({ approvalStatus, createdBy: 'u1' }));
        await expect(run('c1')).resolves.toBe(true);
      }
      expect(getClub).toHaveBeenCalledWith('c1');
      expect(navigate).not.toHaveBeenCalled();
    });

    it('turns away the creator once the club is approved, when they do not preside over it', async () => {
      isAuthenticated.set(true);
      role.set('student');
      getClub.mockResolvedValue(club({ createdBy: 'u1' }));
      await expect(run('c1')).resolves.toBe(false);
      expect(navigate).toHaveBeenCalledWith(['/dashboard']);
    });

    it('turns away anyone when the club cannot be found or read', async () => {
      isAuthenticated.set(true);
      role.set('student');
      getClub.mockResolvedValue(null);
      await expect(run('c1')).resolves.toBe(false);
      getClub.mockRejectedValue(new Error('offline'));
      await expect(run('c1')).resolves.toBe(false);
    });
  });
});
