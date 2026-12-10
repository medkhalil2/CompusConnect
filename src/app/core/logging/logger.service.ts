import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  level: LogLevel;
  message: string;
  context?: Record<string, unknown>;
  timestamp: string;
  url: string;
  userAgent: string;
}

@Injectable({ providedIn: 'root' })
export class LoggerService {
  private readonly isProduction = environment.production;
  private readonly logBuffer: LogEntry[] = [];
  private readonly maxBufferSize = 100;
  private flushInterval?: number;

  constructor() {
    if (this.isProduction) {
      this.startPeriodicFlush();
      this.captureUnhandledErrors();
    }
  }

  debug(message: string, context?: Record<string, unknown>): void {
    this.log('debug', message, context);
  }

  info(message: string, context?: Record<string, unknown>): void {
    this.log('info', message, context);
  }

  warn(message: string, context?: Record<string, unknown>): void {
    this.log('warn', message, context);
  }

  error(message: string, context?: Record<string, unknown>): void {
    this.log('error', message, context);
  }

  private log(level: LogLevel, message: string, context?: Record<string, unknown>): void {
    const entry: LogEntry = {
      level,
      message,
      context,
      timestamp: new Date().toISOString(),
      url: window.location.href,
      userAgent: navigator.userAgent,
    };

    if (!this.isProduction) {
      const style = this.getConsoleStyle(level);
      console[level](`%c[${level.toUpperCase()}] ${message}`, style, context || '');
    }

    this.logBuffer.push(entry);
    if (this.logBuffer.length > this.maxBufferSize) {
      this.logBuffer.shift();
    }
  }

  private getConsoleStyle(level: LogLevel): string {
    const styles: Record<LogLevel, string> = {
      debug: 'color: #6b7280',
      info: 'color: #2563eb',
      warn: 'color: #d97706',
      error: 'color: #dc2626',
    };
    return styles[level];
  }

  private startPeriodicFlush(): void {
    this.flushInterval = window.setInterval(() => this.flush(), 30000);
  }

  private captureUnhandledErrors(): void {
    window.addEventListener('error', (event) => {
      this.error('Unhandled error', {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        stack: event.error?.stack,
      });
    });

    window.addEventListener('unhandledrejection', (event) => {
      this.error('Unhandled promise rejection', {
        reason: event.reason?.toString(),
        stack: event.reason?.stack,
      });
    });
  }

  async flush(): Promise<void> {
    if (this.logBuffer.length === 0) return;

    const logs = [...this.logBuffer];
    this.logBuffer.length = 0;

    try {
      await fetch('/api/logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ logs }),
        keepalive: true,
      });
    } catch {
      // Silently fail - don't spam console
    }
  }

  getBufferedLogs(): LogEntry[] {
    return [...this.logBuffer];
  }

  clearBuffer(): void {
    this.logBuffer.length = 0;
  }
}