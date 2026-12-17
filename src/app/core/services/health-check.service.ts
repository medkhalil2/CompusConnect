import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, catchError, timeout, firstValueFrom } from 'rxjs';
import { RuntimeConfigService } from '../config/runtime-config.service';

export interface HealthCheckResult {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  checks: {
    api: boolean;
    auth: boolean;
    storage: boolean;
    serviceWorker: boolean;
  };
  version: string;
}

@Injectable({ providedIn: 'root' })
export class HealthCheckService {
  constructor(
    private http: HttpClient,
    private runtimeConfig: RuntimeConfigService
  ) {}

  /** Perform comprehensive health check */
  async checkHealth(): Promise<HealthCheckResult> {
    const config = await this.runtimeConfig.load().toPromise();
    const apiBaseUrl = config?.apiBaseUrl || '/api';

    const checks = await Promise.all([
      this.checkApi(apiBaseUrl),
      this.checkAuth(),
      this.checkStorage(),
      this.checkServiceWorker(),
    ]);

    const allHealthy = checks.every(c => c);
    const anyHealthy = checks.some(c => c);

    return {
      status: allHealthy ? 'healthy' : anyHealthy ? 'degraded' : 'unhealthy',
      timestamp: new Date().toISOString(),
      checks: {
        api: checks[0],
        auth: checks[1],
        storage: checks[2],
        serviceWorker: checks[3],
      },
      version: config?.version || '0.1.0',
    };
  }

  /** Check API connectivity */
  private async checkApi(baseUrl: string): Promise<boolean> {
    try {
      // A non-2xx status or a timeout rejects, so reaching the next line means the API answered.
      await firstValueFrom(
        this.http.get<unknown>(`${baseUrl}/health`, { headers: { 'Cache-Control': 'no-cache' } }).pipe(timeout(5000))
      );
      return true;
    } catch {
      return false;
    }
  }

  /** Check authentication status */
  private async checkAuth(): Promise<boolean> {
    try {
      const tokens = localStorage.getItem('cc_tokens');
      if (!tokens) return false;
      
      const parsed = JSON.parse(tokens);
      return !!parsed.accessToken && !!parsed.refreshToken;
    } catch {
      return false;
    }
  }

  /** Check localStorage availability */
  private async checkStorage(): Promise<boolean> {
    try {
      const testKey = '__health_check__';
      localStorage.setItem(testKey, 'test');
      localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  /** Check service worker registration */
  private async checkServiceWorker(): Promise<boolean> {
    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.ready;
        return !!registration.active;
      } catch {
        return false;
      }
    }
    return false;
  }

  /** Quick health check for load balancers */
  quickCheck(): Observable<{ status: string }> {
    return of({ status: 'ok' }).pipe(
      timeout(1000),
      catchError(() => of({ status: 'degraded' }))
    );
  }
}