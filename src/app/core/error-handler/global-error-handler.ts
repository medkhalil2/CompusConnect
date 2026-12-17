import { ErrorHandler, inject, Injectable, NgZone } from '@angular/core';
import { Router } from '@angular/router';
import { LoggerService } from '../logging/logger.service';

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private logger = inject(LoggerService);
  private router = inject(Router);
  private zone = inject(NgZone);

  handleError(error: unknown): void {
    const errorInfo = this.normalizeError(error);
    
    // Log error
    this.logger.error('Global error caught', errorInfo);
    
    // Navigate to error page for critical errors
    if (this.isCriticalError(error)) {
      this.zone.run(() => {
        this.router.navigate(['/error'], { 
          state: { error: errorInfo },
          replaceUrl: true 
        });
      });
    }
  }

  private normalizeError(error: unknown): ErrorInfo {
    if (error instanceof Error) {
      return {
        message: error.message,
        stack: error.stack,
        name: error.name,
        timestamp: new Date().toISOString(),
      };
    }
    if (typeof error === 'string') {
      return {
        message: error,
        timestamp: new Date().toISOString(),
      };
    }
    if (error && typeof error === 'object' && 'message' in error) {
      const e = error as { message: string; status?: number; error?: unknown };
      return {
        message: e.message,
        status: e.status,
        details: e.error,
        timestamp: new Date().toISOString(),
      };
    }
    return {
      message: 'Unknown error',
      details: error,
      timestamp: new Date().toISOString(),
    };
  }

  private isCriticalError(error: unknown): boolean {
    // A canceled or superseded router navigation is not a failure. The router brands those errors.
    if (error && typeof error === 'object' && 'ngNavigationCancelingError' in error) return false;
    if (error instanceof Error && error.name === 'ChunkLoadError') return false;
    if (error && typeof error === 'object' && 'status' in error) {
      const status = (error as { status: number }).status;
      // 4xx errors are not critical (handled by interceptor)
      if (status >= 400 && status < 500) return false;
    }
    return true;
  }
}

interface ErrorInfo {
  message: string;
  stack?: string;
  name?: string;
  status?: number;
  details?: unknown;
  timestamp: string;
  [key: string]: unknown;
}