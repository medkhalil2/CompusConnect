import { Injectable, signal, computed } from '@angular/core';
import { AppConfig, RuntimeConfigService } from '../config/runtime-config.service';

export interface FeatureFlags {
  realtime: boolean;
  offline: boolean;
  analytics: boolean;
  darkMode: boolean;
  notifications: boolean;
  clubRegistration: boolean;
  eventWaitlist: boolean;
}

@Injectable({ providedIn: 'root' })
export class FeatureFlagsService {
  private flags = signal<FeatureFlags>({
    realtime: false,
    offline: true,
    analytics: false,
    darkMode: false,
    notifications: true,
    clubRegistration: true,
    eventWaitlist: true,
  });

  readonly allFlags = computed(() => this.flags());

  constructor(private runtimeConfig: RuntimeConfigService) {
    // Initialize from runtime config
    this.runtimeConfig.load().subscribe((config: AppConfig) => {
      this.updateFlags({
        realtime: config.features?.realtime ?? false,
        offline: config.features?.offline ?? true,
      });
    });
  }

  /** Get a specific flag */
  isEnabled(flag: keyof FeatureFlags): boolean {
    return this.flags()[flag];
  }

  /** Get flag as signal for reactive usage */
  getFlag(flag: keyof FeatureFlags) {
    return computed(() => this.flags()[flag]);
  }

  /** Update multiple flags */
  updateFlags(updates: Partial<FeatureFlags>): void {
    this.flags.update(current => ({ ...current, ...updates }));
  }

  /** Enable a flag */
  enable(flag: keyof FeatureFlags): void {
    this.flags.update(current => ({ ...current, [flag]: true }));
  }

  /** Disable a flag */
  disable(flag: keyof FeatureFlags): void {
    this.flags.update(current => ({ ...current, [flag]: false }));
  }

  /** Toggle a flag */
  toggle(flag: keyof FeatureFlags): void {
    this.flags.update(current => ({ ...current, [flag]: !current[flag] }));
  }

  /** Reset all flags to defaults */
  reset(): void {
    this.flags.set({
      realtime: false,
      offline: true,
      analytics: false,
      darkMode: false,
      notifications: true,
      clubRegistration: true,
      eventWaitlist: true,
    });
  }

  /** Get all flags as object (for debugging) */
  getAll(): FeatureFlags {
    return this.flags();
  }
}