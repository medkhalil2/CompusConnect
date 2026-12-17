import { inject, Injectable } from '@angular/core';
import {
  HttpInterceptor,
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpErrorResponse,
} from '@angular/common/http';
import { Observable, ReplaySubject, Subject, throwError, from } from 'rxjs';
import { catchError, switchMap, take } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

/**
 * Attaches the access token and owns 401 handling: refresh once, replay, and
 * sign out only if the refresh itself fails. It must see a 401 before anything
 * else reacts to it, which is why the error interceptor does not act on 401s.
 *
 * Refresh is single-flight. The server rotates the refresh token with no grace
 * window, so a second concurrent POST /auth/refresh would revoke the family.
 */
@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  private auth = inject(AuthService);

  /** Non-null while a refresh is in flight; a fresh subject per refresh so a later expiry never replays an old token. */
  private refresh$: Subject<string | null> | null = null;

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const sentWith = this.auth.getAccessToken();
    const outgoing = sentWith && !this.skipsToken(req) ? this.addToken(req, sentWith) : req;

    return next.handle(outgoing).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401 && !this.isAuthEndpoint(req)) {
          return this.handle401(req, next, sentWith, error);
        }
        return throwError(() => error);
      }),
    );
  }

  private handle401(
    req: HttpRequest<unknown>,
    next: HttpHandler,
    sentWith: string | null,
    original: HttpErrorResponse,
  ): Observable<HttpEvent<unknown>> {
    // Another request already refreshed while this one was in flight: replay with the current token.
    const current = this.auth.getAccessToken();
    if (!this.refresh$ && current && current !== sentWith) {
      return next.handle(this.addToken(req, current));
    }

    const refresh$ = this.refresh$ ?? this.startRefresh();
    return refresh$.pipe(
      take(1),
      switchMap((token: string | null) => (token ? next.handle(this.addToken(req, token)) : throwError(() => original))),
    );
  }

  private startRefresh(): Subject<string | null> {
    const subject: Subject<string | null> = new ReplaySubject<string | null>(1);
    this.refresh$ = subject;

    from(this.auth.refreshToken()).subscribe({
      next: (token: string | null) => this.settle(subject, token),
      error: () => this.settle(subject, null),
    });
    return subject;
  }

  private settle(subject: Subject<string | null>, token: string | null): void {
    subject.next(token);
    subject.complete();
    this.refresh$ = null;
    if (!token) void this.auth.logout();
  }

  private addToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
    return req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }

  /** These authenticate by credentials or by the refresh cookie, never by the access token. */
  private skipsToken(req: HttpRequest<unknown>): boolean {
    return /\/api\/auth\/(login|register|refresh)\b/.test(req.url);
  }

  /** A 401 here is an answer, not an expired session: logout carries the token but must not trigger a refresh. */
  private isAuthEndpoint(req: HttpRequest<unknown>): boolean {
    return /\/api\/auth\/(login|register|refresh|logout)\b/.test(req.url);
  }
}
