import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

interface AppConfig {
  apiBaseUrl: string;
  wsUrl: string;
  features: { realtime: boolean; offline: boolean };
  appName: string;
  version: string;
}

/** Bootstrap with runtime config loaded first */
async function bootstrap(): Promise<void> {
  // Use native fetch for config loading before Angular bootstrap
  try {
    const response = await fetch('/assets/config/app-config.json', { cache: 'no-cache' });
    if (response.ok) {
      const config = (await response.json()) as AppConfig;
      console.info('[RuntimeConfig] Pre-loaded:', config);
      // Store globally for services to access
      (window as Window & { __APP_CONFIG__?: AppConfig }).__APP_CONFIG__ = config;
    }
  } catch (err) {
    console.warn('[RuntimeConfig] Pre-load failed:', err);
  }

  // Now bootstrap Angular
  await bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
}

bootstrap();