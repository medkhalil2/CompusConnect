import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { UserRole } from '../models';

/**
 * Requires a signed-in user. Sends anonymous visitors to the login page and
 * remembers where they were headed so login can return them there.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.isAuthenticated()) {
    return true;
  }

  router.navigate(['/auth/login'], { queryParams: { returnUrl: state.url } });
  return false;
};

/**
 * Requires one of `roles`. Signed-out users go to login; signed-in users
 * without the role go to the dashboard rather than a dead end.
 */
export function roleGuard(...roles: UserRole[]): CanActivateFn {
  return (route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (!auth.isAuthenticated()) {
      router.navigate(['/auth/login'], { queryParams: { returnUrl: state.url } });
      return false;
    }

    if (auth.hasRole(roles)) {
      return true;
    }

    router.navigate(['/dashboard']);
    return false;
  };
}
