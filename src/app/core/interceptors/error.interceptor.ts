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
import { AuthService } from '../services/auth.service';
import { LoggerService } from '../logging/logger.service';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
@Injectable()
export class ErrorInterceptor implements HttpInterceptor {
  private auth = inject(AuthService);
  private logger = inject(LoggerService);
  private router = inject(Router);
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
            if (!this.isAuthEndpoint(req.url)) {
              this.auth.logout();
              this.router.navigate(['/auth/login']);
              userMessage = 'Session expired. Please sign in again.';
            }
            break;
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

  private isAuthEndpoint(url: string): boolean {
    return url.includes('/api/auth/');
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