import { HTTP_INTERCEPTORS } from '@angular/common/http';
import { AuthInterceptor } from './auth.interceptor';
import { RetryTimeoutInterceptor } from './retry-timeout.interceptor';
import { LoadingInterceptor } from './loading.interceptor';
import { ErrorInterceptor } from './error.interceptor';

export { AuthInterceptor, RetryTimeoutInterceptor, LoadingInterceptor, ErrorInterceptor };

/**
 * The one registration. The first entry is outermost. Auth must wrap everything
 * so its refresh-and-replay sees a 401 before any other layer reacts; Retry is
 * next so a replayed request still gets its retry policy; Error is innermost.
 */
export const httpInterceptorProviders = [
  { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true },
  { provide: HTTP_INTERCEPTORS, useClass: RetryTimeoutInterceptor, multi: true },
  { provide: HTTP_INTERCEPTORS, useClass: LoadingInterceptor, multi: true },
  { provide: HTTP_INTERCEPTORS, useClass: ErrorInterceptor, multi: true },
];
