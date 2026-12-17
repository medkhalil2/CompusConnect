import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AppConfig, RuntimeConfigService } from '../config/runtime-config.service';
import { FeatureFlagsService } from './feature-flags.service';

function create(features?: Partial<AppConfig['features']>): FeatureFlagsService {
  TestBed.configureTestingModule({
    providers: [{ provide: RuntimeConfigService, useValue: { load: () => of({ features } as AppConfig) } }],
  });
  return TestBed.inject(FeatureFlagsService);
}

describe('FeatureFlagsService', () => {
  it('takes realtime and offline from the runtime config and leaves the other flags at their defaults', () => {
    const flags = create({ realtime: true, offline: false });
    expect(flags.isEnabled('realtime')).toBe(true);
    expect(flags.isEnabled('offline')).toBe(false);
    expect(flags.isEnabled('notifications')).toBe(true);
    expect(flags.isEnabled('analytics')).toBe(false);
  });

  it('falls back to the defaults when the config has no features', () => {
    const flags = create(undefined);
    expect(flags.isEnabled('realtime')).toBe(false);
    expect(flags.isEnabled('offline')).toBe(true);
  });

  it('enable, disable, toggle and updateFlags change only the named flags, and getFlag follows them', () => {
    const flags = create({});
    const dark = flags.getFlag('darkMode');
    expect(dark()).toBe(false);

    flags.enable('darkMode');
    expect(dark()).toBe(true);
    flags.toggle('darkMode');
    expect(dark()).toBe(false);
    flags.toggle('darkMode');
    flags.disable('darkMode');
    expect(dark()).toBe(false);

    flags.updateFlags({ analytics: true, eventWaitlist: false });
    expect(flags.allFlags()).toMatchObject({ analytics: true, eventWaitlist: false, clubRegistration: true });
  });

  it('reset restores every default', () => {
    const flags = create({ realtime: true });
    flags.updateFlags({ analytics: true, offline: false });
    flags.reset();
    expect(flags.getAll()).toEqual({
      realtime: false, offline: true, analytics: false, darkMode: false,
      notifications: true, clubRegistration: true, eventWaitlist: true,
    });
  });
});
