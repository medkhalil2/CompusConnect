import { inject, Injectable } from '@angular/core';
import {
  HttpInterceptor,
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpErrorResponse,
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { LoggerService } from '../logging/logger.service';
import { MatSnackBar } from '@angular/material/snack-bar';
@Injectable()
export class ErrorInterceptor implements HttpInterceptor {
  private logger = inject(LoggerService);
  private snackBar = inject(MatSnackBar);

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    return next.handle(req).pipe(
      catchError((error: HttpErrorResponse) => {
        this.logger.error(`HTTP ${error.status} ${req.method} ${req.url}`, {
          status: error.status,
          statusText: error.statusText,
          url: req.url,
          method: req.method,
          error: error.error,
        });

        let userMessage = 'An unexpected error occurred';

        switch (error.status) {
          case 0:
            userMessage = 'Network error. Please check your connection.';
            break;
          case 400:
            userMessage = this.extractErrorMessage(error) || 'Invalid request';
            break;
          case 401:
            // The auth interceptor owns 401: it refreshes and replays, and signs out if that fails.
            // Anonymous bootstrap and a wrong password are expected answers, not toast-worthy errors.
            return throwError(() => error);
          case 403:
            userMessage = 'You do not have permission to perform this action.';
            break;
          case 404:
            userMessage = 'The requested resource was not found.';
            break;
          case 409:
            userMessage = this.extractErrorMessage(error) || 'Conflict occurred';
            break;
          case 422:
            userMessage = this.extractValidationErrors(error);
            break;
          case 429:
            userMessage = 'Too many requests. Please wait and try again.';
            break;
          case 500:
            userMessage = 'Server error. Please try again later.';
            break;
          case 503:
            userMessage = 'Service temporarily unavailable. Please try again later.';
            break;
          default:
            userMessage = `Error ${error.status}: ${error.statusText}`;
        }

        if (error.status >= 500 || error.status === 0) {
          this.showSnackBar(userMessage, 'error');
        } else if (error.status >= 400) {
          this.showSnackBar(userMessage, 'warn');
        }

        return throwError(() => error);
      })
    );
  }

  private extractErrorMessage(error: HttpErrorResponse): string | null {
    if (error.error?.message) return error.error.message;
    if (error.error?.error) return error.error.error;
    if (typeof error.error === 'string') return error.error;
    return null;
  }

  private extractValidationErrors(error: HttpErrorResponse): string {
    if (error.error?.errors) {
      const messages = Object.entries(error.error.errors)
        .flatMap(([, messages]) => 
          Array.isArray(messages) ? messages : [messages]
        )
        .join(', ');
      return messages || 'Validation failed';
    }
    return this.extractErrorMessage(error) || 'Validation failed';
  }

  private showSnackBar(message: string, type: 'error' | 'warn' | 'info' = 'error'): void {
    this.snackBar.open(message, 'Dismiss', {
      duration: type === 'error' ? 8000 : 5000,
      panelClass: [`snackbar-${type}`],
      horizontalPosition: 'end',
      verticalPosition: 'bottom',
    });
  }
}