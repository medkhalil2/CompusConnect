import { Injectable, signal, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { ApiClient } from '../api/api-client.service';
import { toUser } from '../api/mappers';
import type { AuthResponseDto, MeDto, MemberRole } from '../api/dto';
import { Club, User, UserRole, LoginCredentials, RegisterData } from '../models';

/** Refresh this long before the server-side expiry so a request in flight never carries a dead token. */
const EXPIRY_SKEW_MS = 10_000;

/** Web Locks name every tab of this origin queues on before rotating the shared refresh cookie. */
const REFRESH_LOCK = 'cc-auth-refresh';

/** What the profile endpoint accepts. Email is not editable server-side. */
export type ProfileUpdate = Partial<Pick<User, 'firstName' | 'lastName' | 'avatarUrl'>>;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiClient);
  private readonly router = inject(Router);

  /** Access token. Memory only: never written to localStorage or sessionStorage. */
  readonly accessToken = signal<string | null>(null);
  /** Epoch ms after which the access token must not be used. */
  private readonly expiresAt = signal(0);

  readonly currentUser = signal<User | null>(null);
  /** Active club memberships, keyed by club id. */
  readonly clubRoles = signal<Record<string, MemberRole>>({});

  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);

  readonly isAuthenticated = computed(() => !!this.currentUser() && !!this.accessToken());
  readonly userRole = computed(() => this.currentUser()?.role ?? null);

  readonly isStudent = computed(() => this.userRole() === 'student');
  readonly isFaculty = computed(() => this.userRole() === 'faculty');
  readonly isAdmin = computed(() => this.userRole() === 'admin');
  readonly isStaff = computed(() => this.isFaculty() || this.isAdmin());
  /**
   * `club_admin` is never a stored role. A user administers clubs when they hold
   * officer or president in at least one; a plain `member` role confers nothing.
   */
  readonly isClubAdmin = computed(() => Object.values(this.clubRoles()).some(r => r !== 'member'));

  /**
   * One refresh at a time: rotation has no grace window, so a second concurrent POST revokes the family.
   * This de-duplicates within the tab; `refreshAcrossTabs` queues the tabs behind one another.
   */
  private inflightRefresh: Promise<string | null> | null = null;

  /** Restore a session from the httpOnly refresh cookie. A failed refresh simply means signed out. */
  async bootstrap(): Promise<void> {
    const token = await this.refreshToken();
    if (!token) return;
    try {
      this.applyMe(await firstValueFrom(this.api.get<MeDto>('/auth/me')));
    } catch {
      this.clearSession();
    }
  }

  async login(credentials: LoginCredentials): Promise<User> {
    const { email, password, rememberMe } = credentials;
    return this.authenticate(() => this.api.post<AuthResponseDto>('/auth/login', { email, password, rememberMe }), 'Login failed');
  }

  async register(data: RegisterData): Promise<User> {
    if (data.confirmPassword !== undefined && data.password !== data.confirmPassword) {
      const message = 'Passwords do not match';
      this.error.set(message);
      throw new Error(message);
    }
    // The server always creates a student; a role is never sent.
    const { email, password, firstName, lastName, rememberMe } = data;
    return this.authenticate(
      () => this.api.post<AuthResponseDto>('/auth/register', { email, password, firstName, lastName, rememberMe }),
      'Registration failed',
    );
  }

  /** Always ends signed out locally, even when the server cannot be reached. */
  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.api.post<void>('/auth/logout'));
    } catch {
      // The local session is dropped regardless; the cookie expires on its own.
    } finally {
      this.clearSession();
      void this.router.navigate(['/auth/login']);
    }
  }

  /** Exchange the refresh cookie for a new access token. Concurrent callers share one request. Never rejects. */
  refreshToken(): Promise<string | null> {
    this.inflightRefresh ??= this.refreshAcrossTabs().finally(() => (this.inflightRefresh = null));
    return this.inflightRefresh;
  }

  getAccessToken(): string | null {
    return this.accessToken();
  }

  /** True once the access token is at or past its expiry (with skew). */
  isTokenExpired(): boolean {
    return Date.now() >= this.expiresAt() - EXPIRY_SKEW_MS;
  }

  async updateProfile(updates: ProfileUpdate): Promise<User> {
    if (!this.currentUser()) throw new Error('Not authenticated');
    const me = await firstValueFrom(this.api.patch<MeDto>('/auth/profile', updates));
    this.applyMe(me);
    return toUser(me.user);
  }

  /** Revokes every refresh family server-side, including this one, so the session ends here too. */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await firstValueFrom(this.api.patch<void>('/auth/password', { currentPassword, newPassword }));
    this.clearSession();
    void this.router.navigate(['/auth/login']);
  }

  /** Rejected with 409 SOLE_PRESIDENT when it would orphan a club; the caller shows the message. */
  async deleteAccount(): Promise<void> {
    const id = this.currentUser()?.id;
    await firstValueFrom(this.api.del<void>('/auth/account'));
    if (id) {
      Object.keys(localStorage)
        .filter(k => k.startsWith(`cc_settings_${id}_`))
        .forEach(k => localStorage.removeItem(k));
    }
    this.clearSession();
    void this.router.navigate(['/auth/login']);
  }

  hasRole(roles: UserRole | UserRole[]): boolean {
    const role = this.userRole();
    if (!role) return false;
    return (Array.isArray(roles) ? roles : [roles]).includes(role);
  }

  /** Navigation hint only; the server enforces. Officers and presidents of the club, and admins. */
  canManageClub(clubId: string): boolean {
    if (this.isAdmin()) return true;
    const role = this.clubRoles()[clubId];
    return role === 'officer' || role === 'president';
  }

  /**
   * Edit (and resubmit) a club, mirroring the server's `assertCanManage`: an admin, the club's president, or
   * its creator while it is pending or rejected, before any president membership exists. Navigation hint only.
   */
  canEditClub(club: Pick<Club, 'id' | 'approvalStatus' | 'createdBy'>): boolean {
    if (this.isAdmin() || this.clubRoles()[club.id] === 'president') return true;
    return club.approvalStatus !== 'approved' && club.createdBy === this.currentUser()?.id;
  }

  private async authenticate(call: () => Observable<AuthResponseDto>, fallback: string): Promise<User> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const res = await firstValueFrom(call());
      this.setToken(res.accessToken, res.expiresIn);
      this.applyMe(res);
      return toUser(res.user);
    } catch (err) {
      this.error.set(messageOf(err, fallback));
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Every tab shares one refresh cookie, and presenting a cookie another tab has just rotated revokes the
   * whole family, signing the user out everywhere. Holding a cross-tab lock for the rotation makes each tab
   * send the cookie the previous one left behind. Without the Web Locks API, or if the lock cannot be
   * taken, the tab refreshes on its own as before.
   */
  private async refreshAcrossTabs(): Promise<string | null> {
    const locks = globalThis.navigator?.locks;
    if (!locks) return this.doRefresh();
    const stale = this.accessToken();
    try {
      return await locks.request(REFRESH_LOCK, (): Promise<string | null> | string => {
        // A sign-in in this tab may have delivered a token while the refresh queued; rotating again would waste it.
        const current = this.accessToken();
        return current && current !== stale && !this.isTokenExpired() ? current : this.doRefresh();
      });
    } catch {
      return this.doRefresh();
    }
  }

  private async doRefresh(): Promise<string | null> {
    try {
      const res = await firstValueFrom(this.api.post<AuthResponseDto>('/auth/refresh'));
      this.setToken(res.accessToken, res.expiresIn);
      return res.accessToken;
    } catch {
      this.clearSession();
      return null;
    }
  }

  private setToken(token: string, expiresInSeconds: number): void {
    this.accessToken.set(token);
    this.expiresAt.set(Date.now() + expiresInSeconds * 1000);
  }

  private applyMe(me: Pick<MeDto, 'user' | 'clubRoles'>): void {
    this.currentUser.set(toUser(me.user));
    this.clubRoles.set(me.clubRoles);
  }

  private clearSession(): void {
    this.accessToken.set(null);
    this.expiresAt.set(0);
    this.currentUser.set(null);
    this.clubRoles.set({});
    this.error.set(null);
  }
}

function messageOf(err: unknown, fallback: string): string {
  const body = (err as { error?: { message?: unknown } })?.error;
  return typeof body?.message === 'string' ? body.message : err instanceof Error ? err.message : fallback;
}
