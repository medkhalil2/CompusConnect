import { inject, Injectable } from '@angular/core';
import {
  HttpInterceptor,
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpErrorResponse,
} from '@angular/common/http';
import { Observable, throwError, timer } from 'rxjs';
import { retryWhen, mergeMap, take } from 'rxjs/operators';
import { LoggerService } from '../logging/logger.service';

@Injectable()
export class RetryTimeoutInterceptor implements HttpInterceptor {
  private logger = inject(LoggerService);
  
  private readonly MAX_RETRIES = 3;
  private readonly RETRY_DELAY_MS = 1000;
  private readonly TIMEOUT_MS = 30000;
  
  private readonly RETRYABLE_STATUS_CODES = [0, 408, 429, 500, 502, 503, 504];
  private readonly RETRYABLE_METHODS = ['GET', 'HEAD', 'OPTIONS', 'PUT', 'DELETE'];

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
      retryWhen(errors => 
        errors.pipe(
          mergeMap((error: unknown, index: number) => {
            const retryAttempt = index + 1;
            const httpError = error as HttpErrorResponse;
            
            if (!this.shouldRetry(httpError, retryAttempt)) {
              this.logger.warn(`Request failed, not retrying: ${req.method} ${req.url}`, {
                status: httpError.status,
                attempt: retryAttempt,
              });
              return throwError(() => error);
            }

            const delay = this.calculateDelay(retryAttempt);
            
            this.logger.warn(`Retrying request (attempt ${retryAttempt}/${this.MAX_RETRIES}): ${req.method} ${req.url}`, {
              status: httpError.status,
              delay: `${delay}ms`,
            });

            return timer(delay);
          }),
          take(this.MAX_RETRIES)
        )
      )
    );
  }

  private shouldRetry(error: HttpErrorResponse, attempt: number): boolean {
    if (attempt >= this.MAX_RETRIES) {
      return false;
    }

    if (error.status === 0) {
      return true;
    }

    return this.RETRYABLE_STATUS_CODES.includes(error.status);
  }

  private calculateDelay(attempt: number): number {
    const baseDelay = this.RETRY_DELAY_MS * Math.pow(2, attempt - 1);
    const jitter = Math.random() * 1000;
    return Math.min(baseDelay + jitter, 10000);
  }
}