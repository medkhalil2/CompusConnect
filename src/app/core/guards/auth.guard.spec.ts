import { TestBed } from '@angular/core/testing';
import { Router, RouterStateSnapshot, ActivatedRouteSnapshot } from '@angular/router';
import { signal } from '@angular/core';
import { authGuard, roleGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';
import { UserRole } from '../models';

describe('auth guards', () => {
  let navigate: jest.Mock;
  let isAuthenticated: ReturnType<typeof signal<boolean>>;
  let role: ReturnType<typeof signal<UserRole | null>>;

  const route = {} as ActivatedRouteSnapshot;
  const stateFor = (url: string) => ({ url }) as RouterStateSnapshot;

  beforeEach(() => {
    navigate = jest.fn();
    isAuthenticated = signal(false);
    role = signal<UserRole | null>(null);

    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { navigate } },
        {
          provide: AuthService,
          useValue: {
            isAuthenticated,
            userRole: role,
            hasRole: (roles: UserRole | UserRole[]) => {
              const current = role();
              if (!current) return false;
              return (Array.isArray(roles) ? roles : [roles]).includes(current);
            },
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

    it('redirects an anonymous visitor to login with a returnUrl', () => {
      expect(runAuthGuard('/events/evt-1')).toBe(false);
      expect(navigate).toHaveBeenCalledWith(['/auth/login'], {
        queryParams: { returnUrl: '/events/evt-1' },
      });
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
});
