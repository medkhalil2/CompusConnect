import { inject, Injectable } from '@angular/core';
import {
  HttpInterceptor,
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpErrorResponse,
} from '@angular/common/http';
import { Observable, throwError, timer } from 'rxjs';
import { retry } from 'rxjs/operators';
import { LoggerService } from '../logging/logger.service';

@Injectable()
export class RetryTimeoutInterceptor implements HttpInterceptor {
  private logger = inject(LoggerService);
  
  private readonly MAX_RETRIES = 3;
  private readonly RETRY_DELAY_MS = 1000;
  private readonly TIMEOUT_MS = 30000;
  private readonly MAX_RETRY_AFTER_MS = 30000;
  
  private readonly RETRYABLE_STATUS_CODES = [0, 408, 429, 500, 502, 503, 504];
  private readonly RETRYABLE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (!this.RETRYABLE_METHODS.includes(req.method)) {
      return this.handleRequest(req, next);
    }

    const requestWithTimeout = this.addTimeout(req, next);
    return this.addRetry(requestWithTimeout, req);
  }

  private handleRequest(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    return next.handle(req);
  }

  private addTimeout(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    return new Observable(observer => {
      const timeoutId = setTimeout(() => {
        observer.error(new HttpErrorResponse({
          error: 'Request timeout',
          status: 408,
          statusText: 'Request Timeout',
          url: req.url,
        }));
      }, this.TIMEOUT_MS);

      const subscription = next.handle(req).subscribe({
        next: (event: HttpEvent<unknown>) => observer.next(event),
        error: (err: unknown) => observer.error(err),
        complete: () => observer.complete(),
      });

      return () => {
        clearTimeout(timeoutId);
        subscription.unsubscribe();
      };
    });
  }

  private addRetry(
    source: Observable<HttpEvent<unknown>>,
    req: HttpRequest<unknown>
  ): Observable<HttpEvent<unknown>> {
    return source.pipe(
      retry({
        count: this.MAX_RETRIES,
        delay: (error: unknown, retryCount: number) => {
          const httpError = error as HttpErrorResponse;
          if (!this.RETRYABLE_STATUS_CODES.includes(httpError.status)) {
            this.logger.warn(`Request failed, not retrying: ${req.method} ${req.url}`, {
              status: httpError.status,
            });
            return throwError(() => error);
          }

          const delay = this.retryDelay(httpError, retryCount);
          this.logger.warn(`Retrying request (retry ${retryCount}/${this.MAX_RETRIES}): ${req.method} ${req.url}`, {
            status: httpError.status,
            delay: `${delay}ms`,
          });
          return timer(delay);
        },
      })
    );
  }

  /** A server-stated Retry-After wins over backoff; otherwise exponential backoff with jitter. */
  private retryDelay(error: HttpErrorResponse, retryCount: number): number {
    const fromHeader = this.parseRetryAfter(error.headers?.get('Retry-After'));
    if (fromHeader !== null) return Math.min(fromHeader, this.MAX_RETRY_AFTER_MS);
    const base = this.RETRY_DELAY_MS * Math.pow(2, retryCount - 1);
    return Math.min(base + Math.random() * 1000, 10000);
  }

  /** Retry-After is delta-seconds or an HTTP date. */
  private parseRetryAfter(value: string | null | undefined): number | null {
    if (!value) return null;
    const seconds = Number(value);
    if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
    const at = Date.parse(value);
    return Number.isNaN(at) ? null : Math.max(0, at - Date.now());
  }
}
