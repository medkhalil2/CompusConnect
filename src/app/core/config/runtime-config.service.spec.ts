import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { AppConfig, RuntimeConfigService } from './runtime-config.service';

const cfg: AppConfig = {
  apiBaseUrl: '/custom', wsUrl: '/ws', features: { realtime: true, offline: false }, appName: 'X', version: '9.9.9',
};

describe('RuntimeConfigService', () => {
  let service: RuntimeConfigService;
  let http: HttpTestingController;

  beforeEach(() => {
    jest.spyOn(console, 'info').mockImplementation(() => undefined);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    delete window.__APP_CONFIG__;
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(RuntimeConfigService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    delete window.__APP_CONFIG__;
    jest.restoreAllMocks();
    http.verify();
  });

  it('prefers the config main.ts pre-loaded on window, without any request', async () => {
    window.__APP_CONFIG__ = cfg;
    expect(await firstValueFrom(service.load())).toBe(cfg);
    expect(service.getConfig()).toBe(cfg);
  });

  it('fetches the asset once, then serves the cached copy', async () => {
    const first = firstValueFrom(service.load());
    http.expectOne('/assets/config/app-config.json').flush(cfg);
    expect(await first).toEqual(cfg);

    expect(await firstValueFrom(service.load())).toEqual(cfg);
    http.expectNone('/assets/config/app-config.json');
  });

  it('falls back to the built-in defaults when the asset cannot be loaded', async () => {
    const result = firstValueFrom(service.load());
    http.expectOne('/assets/config/app-config.json').flush('nope', { status: 404, statusText: 'Not Found' });
    expect(await result).toMatchObject({ apiBaseUrl: '/api', features: { realtime: false, offline: true } });
    expect(service.getConfig()?.appName).toBe('CampusConnect');
  });

  it('get returns the loaded value, else the supplied default', () => {
    expect(service.get('appName', 'fallback')).toBe('fallback');
    window.__APP_CONFIG__ = cfg;
    service.load().subscribe();
    expect(service.get('appName', 'fallback')).toBe('X');
  });
});
