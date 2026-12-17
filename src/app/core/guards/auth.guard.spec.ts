import { TestBed } from '@angular/core/testing';
import { Router, RouterStateSnapshot, ActivatedRouteSnapshot, convertToParamMap } from '@angular/router';
import { signal } from '@angular/core';
import { authGuard, roleGuard, clubManagerGuard, contentCreatorGuard } from './auth.guard';
import { guestGuard } from './guest.guard';
import { AuthService } from '../services/auth.service';
import { UserRole } from '../models';

describe('auth guards', () => {
  let navigate: jest.Mock;
  let isAuthenticated: ReturnType<typeof signal<boolean>>;
  let role: ReturnType<typeof signal<UserRole | null>>;
  let clubRoles: Record<string, string>;
  let expired: boolean;
  let refreshToken: jest.Mock;

  const route = {} as ActivatedRouteSnapshot;
  const stateFor = (url: string) => ({ url }) as RouterStateSnapshot;

  beforeEach(() => {
    navigate = jest.fn();
    isAuthenticated = signal(false);
    role = signal<UserRole | null>(null);
    clubRoles = {};
    expired = false;
    refreshToken = jest.fn().mockResolvedValue('fresh');

    const hasRole = (roles: UserRole | UserRole[]) => {
      const current = role();
      if (!current) return false;
      return (Array.isArray(roles) ? roles : [roles]).includes(current);
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { navigate } },
        {
          provide: AuthService,
          useValue: {
            isAuthenticated,
            userRole: role,
            hasRole,
            isTokenExpired: () => expired,
            refreshToken,
            isClubAdmin: () => Object.values(clubRoles).some(r => r !== 'member'),
            isAdmin: () => role() === 'admin',
            clubRoles: () => clubRoles,
          },
        },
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

    it('turns away an officer, who may manage members but not edit the club', () => {
      isAuthenticated.set(true);
      role.set('student');
      clubRoles = { c1: 'officer' };
      expect(run('c1')).toBe(false);
    });

    it('allows an admin', () => {
      isAuthenticated.set(true);
      role.set('admin');
      expect(run('c1')).toBe(true);
    });

    it('turns away a president of a different club', () => {
      isAuthenticated.set(true);
      role.set('student');
      clubRoles = { c2: 'president' };
      expect(run('c1')).toBe(false);
    });
  });
});
