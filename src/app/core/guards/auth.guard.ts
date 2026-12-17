import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { ClubService } from '../services/club.service';
import { UserRole } from '../models';

/**
 * Requires a signed-in user with a live token. An expired token is refreshed
 * first; if that fails the user is sent to login. Anonymous visitors go to login
 * and the intended URL is remembered so login can return them there.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toLogin = () => {
    router.navigate(['/auth/login'], { queryParams: { returnUrl: state.url } });
    return false;
  };

  if (!auth.isAuthenticated()) return toLogin();
  if (!auth.isTokenExpired()) return true;
  return auth.refreshToken().then(token => (token ? true : toLogin()));
};

/**
 * Runs `allowed` for a signed-in user; those it rejects go to the dashboard
 * rather than a dead end. These mirror the server's authorization matrix for
 * navigation only, the server enforces.
 */
function permissionGuard(
  allowed: (auth: AuthService, route: ActivatedRouteSnapshot) => boolean | Promise<boolean>,
): CanActivateFn {
  return (route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);

    const verdict = (ok: boolean): boolean => {
      if (!ok) router.navigate(['/dashboard']);
      return ok;
    };
    const decide = (): boolean | Promise<boolean> => {
      const answer = allowed(auth, route);
      return typeof answer === 'boolean' ? verdict(answer) : answer.then(verdict, () => verdict(false));
    };

    const session = authGuard(route, state);
    return typeof session === 'boolean'
      ? session && decide()
      : (session as Promise<boolean>).then(ok => ok && decide());
  };
}

/** Requires one of `roles`. */
export function roleGuard(...roles: UserRole[]): CanActivateFn {
  return permissionGuard(auth => auth.hasRole(roles));
}

/** Create/edit events and announcements: faculty, admin, or an officer/president of some club. */
export const contentCreatorGuard: CanActivateFn = permissionGuard(
  auth => auth.hasRole(['faculty', 'admin']) || auth.isClubAdmin(),
);

/**
 * Edit a club (`:id`), as `AuthService.canEditClub` decides: an admin, its president, or its creator until it
 * is approved. Officers manage members, not the club itself. Only the creator case needs the club's record.
 */
export const clubManagerGuard: CanActivateFn = (route, state) => {
  const clubs = inject(ClubService);
  return permissionGuard((auth, { paramMap }) => {
    const id = paramMap.get('id');
    if (!id) return false;
    if (auth.isAdmin() || auth.clubRoles()[id] === 'president') return true;
    return clubs.getClub(id).then(club => !!club && auth.canEditClub(club));
  })(route, state);
};
