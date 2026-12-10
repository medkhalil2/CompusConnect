import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, tap, catchError } from 'rxjs';

export interface AppConfig {
  apiBaseUrl: string;
  wsUrl: string;
  features: {
    realtime: boolean;
    offline: boolean;
  };
  appName: string;
  version: string;
}

declare global {
  interface Window {
    __APP_CONFIG__?: AppConfig;
  }
}

@Injectable({ providedIn: 'root' })
export class RuntimeConfigService {
  private config?: AppConfig;
  private readonly configUrl = '/assets/config/app-config.json';

  constructor(private http: HttpClient) {}

  /** Load config from pre-loaded window object or fetch from assets */
  load(): Observable<AppConfig> {
    if (this.config) {
      return of(this.config);
    }

    // Check for pre-loaded config from main.ts
    if (window.__APP_CONFIG__) {
      this.config = window.__APP_CONFIG__;
      console.info('[RuntimeConfig] Using pre-loaded config:', this.config);
      return of(this.config);
    }

    // Fallback to HTTP fetch
    return this.http.get<AppConfig>(this.configUrl, { headers: { 'Cache-Control': 'no-cache' } }).pipe(
      tap((config: AppConfig) => {
        this.config = config;
        console.info('[RuntimeConfig] Loaded via HTTP:', config);
      }),
      catchError((err) => {
        console.warn('[RuntimeConfig] Failed to load config, using defaults:', err);
        this.config = this.getDefaults();
        return of(this.config);
      })
    );
  }

  /** Get loaded config (must call load() first) */
  getConfig(): AppConfig | undefined {
    return this.config;
  }

  /** Get config value with optional default */
  get<K extends keyof AppConfig>(key: K, defaultValue?: AppConfig[K]): AppConfig[K] | undefined {
    return this.config?.[key] ?? defaultValue;
  }

  private getDefaults(): AppConfig {
    return {
      apiBaseUrl: 'http://localhost:3000/api',
      wsUrl: 'ws://localhost:3000/ws',
      features: { realtime: false, offline: true },
      appName: 'CampusConnect',
      version: '0.1.0',
    };
  }
}