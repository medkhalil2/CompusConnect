import { computed, effect, signal, untracked, type Signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import type { AuthService } from './auth.service';

/**
 * A cache that belongs to one signed-in user. Reads return `empty` unless the cache was filled for the
 * user who is signed in now, so a sign-out or a switch of account hides the previous user's data at once,
 * with no effect or reset to forget. A response that lands after the user changed is dropped, never cached.
 */
export class UserScoped<T> {
  private readonly state = signal<{ uid: string; value: T } | null>(null);
  readonly value: Signal<T>;

  constructor(
    private readonly auth: AuthService,
    private readonly empty: T,
  ) {
    this.value = computed(() => {
      const s = this.state();
      return s !== null && s.uid === this.auth.currentUser()?.id ? s.value : this.empty;
    });
    // The read above is already correct the instant the user changes; this releases the old user's data
    // so that signing back in later starts from a fresh fetch rather than a stale copy.
    effect(() => {
      const uid = this.auth.currentUser()?.id;
      untracked(() => {
        if (this.state()?.uid !== uid) this.state.set(null);
      });
    });
  }

  /** `uid` is the user who issued the request; a mismatch with the signed-in user means the answer is stale. */
  set(value: T, uid: string | null): void {
    if (uid === null || uid !== this.auth.currentUser()?.id) return;
    this.state.set({ uid, value });
  }

  update(fn: (current: T) => T, uid: string | null): void {
    if (uid === null || uid !== this.auth.currentUser()?.id) return;
    this.set(fn(this.value()), uid);
  }
}

/** True for a 404 from the API, the one status that means "no such record" rather than "something broke". */
export function isNotFound(err: unknown): boolean {
  return err instanceof HttpErrorResponse && err.status === 404;
}

/** Replaces records that share an id with the incoming copy and appends the rest. */
export function upsertById<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const byId = new Map(incoming.map(r => [r.id, r]));
  const merged = current.map(r => byId.get(r.id) ?? r);
  const known = new Set(current.map(r => r.id));
  return [...merged, ...incoming.filter(r => !known.has(r.id))];
}

export const seg = (id: string): string => encodeURIComponent(id);

/** A `Date` (or an ISO string a form handed over) as the ISO string the API accepts. */
export const iso = (d: Date | string): string => new Date(d).toISOString();
