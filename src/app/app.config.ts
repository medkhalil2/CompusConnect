import { ApplicationConfig, provideZoneChangeDetection, ErrorHandler, APP_INITIALIZER } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideServiceWorker } from '@angular/service-worker';
import { environment } from '../environments/environment';

import { routes } from './app.routes';
import { GlobalErrorHandler } from './core/error-handler/global-error-handler';
import { httpInterceptorProviders } from './core/interceptors';
import { RuntimeConfigService } from './core/config/runtime-config.service';
import { BackgroundSyncService } from './core/services/background-sync.service';
import { AuthService } from './core/services/auth.service';
import { LoggerService } from './core/logging/logger.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient(withInterceptorsFromDi()),
    provideAnimationsAsync(),
    provideServiceWorker('ngsw-worker.js', {
      enabled: environment.production || environment.features?.offline,
      registrationStrategy: 'registerWhenStable:30000'
    }),
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
    ...httpInterceptorProviders,
    {
      provide: APP_INITIALIZER,
      useFactory: (config: RuntimeConfigService) => () => config.load().toPromise(),
      deps: [RuntimeConfigService],
      multi: true
    },
    {
      // Restores the session from the refresh cookie before the first route guard runs; never rejects.
      provide: APP_INITIALIZER,
      useFactory: (auth: AuthService) => () => auth.bootstrap(),
      deps: [AuthService],
      multi: true
    },
    {
      provide: APP_INITIALIZER,
      // The offline queue is a convenience: a browser without IndexedDB must still boot, so a failed open is
      // logged, not thrown, but it is awaited so that it is never an unhandled rejection.
      useFactory: (sync: BackgroundSyncService, logger: LoggerService) => async () => {
        try {
          await sync.init();
        } catch (err) {
          logger.warn('Offline queue unavailable; changes made offline will not be retried', { error: String(err) });
        }
        sync.setupOnlineListener();
      },
      deps: [BackgroundSyncService, LoggerService],
      multi: true
    }
  ]
};