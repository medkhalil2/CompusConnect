import { Injectable, computed, effect, inject, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { io, type Socket } from 'socket.io-client';
import { Notification, NotificationType, PaginatedResponse } from '../models';
import { ApiClient } from '../api/api-client.service';
import { toNotification, toPaginated } from '../api/mappers';
import type { NotificationDto, NotificationPreferencesDto, PaginatedDto } from '../api/dto';
import { AuthService } from './auth.service';
import { UserScoped, seg, upsertById } from './service-support';

/** Consecutive handshake rejections tolerated before realtime gives up until the next explicit connect. */
const MAX_AUTH_RETRIES = 3;

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly api = inject(ApiClient);
  private readonly auth = inject(AuthService);

  /** The page the user last loaded, plus anything pushed since. Owner-scoped on the server and per user here. */
  private readonly page = new UserScoped<Notification[]>(this.auth, []);
  /** The server's count of unread notifications across every page, not just the loaded one. */
  private readonly unread = new UserScoped<number>(this.auth, 0);

  private socket: Socket | null = null;
  private authFailures = 0;
  private lastUid: string | null = null;

  readonly notifications = this.page.value;

  readonly unreadNotifications = computed(() =>
    this.notifications().filter(n => !n.isRead)
  );

  readonly unreadCount = this.unread.value;

  constructor() {
    // Realtime follows the account: signing out drops the socket, switching account reconnects with that
    // account's token. No timer is started here; push arrives from the server through `connectRealtime()`.
    effect(() => {
      const uid = this.auth.currentUser()?.id ?? null;
      untracked(() => {
        if (uid === this.lastUid) return;
        this.lastUid = uid;
        if (!this.socket) return;
        this.socket.disconnect();
        if (uid) void this.open();
      });
    });
  }

  private uid(): string | null {
    return this.auth.currentUser()?.id ?? null;
  }

  /**
   * Opens the realtime connection once. The server closes the socket when the 15-minute access token
   * expires, so the handshake reads the token afresh each time and an expiry drop triggers a token refresh
   * and a reconnect.
   */
  connectRealtime(): void {
    if (this.socket) return;
    this.lastUid = this.uid();
    const socket = io({
      path: '/socket.io',
      autoConnect: false,
      auth: cb => cb({ token: this.auth.getAccessToken() ?? '' }),
    });
    this.socket = socket;

    socket.on('connect', () => {
      this.authFailures = 0;
      // Anything pushed while the socket was down is missed; the count is re-read rather than guessed.
      void this.refreshUnreadCount().catch(() => undefined);
    });
    socket.on('notification', (dto: NotificationDto) => this.receive(toNotification(dto)));
    socket.on('disconnect', (reason: string) => {
      // `io server disconnect` is the server ending the session (token expiry); socket.io will not retry it.
      if (reason === 'io server disconnect') void this.reopen();
    });
    socket.on('connect_error', (err: Error) => {
      if (err.message === 'UNAUTHENTICATED' && ++this.authFailures <= MAX_AUTH_RETRIES) void this.reopen();
    });

    void this.open();
  }

  disconnectRealtime(): void {
    this.socket?.disconnect();
    this.socket = null;
    this.authFailures = 0;
  }

  /** Connects with a token that is not about to expire. */
  private async open(): Promise<void> {
    const token = this.auth.isTokenExpired() ? await this.auth.refreshToken() : this.auth.getAccessToken();
    if (token) this.socket?.connect();
  }

  private async reopen(): Promise<void> {
    const token = await this.auth.refreshToken();
    if (token) this.socket?.connect();
  }

  private receive(n: Notification): void {
    const uid = this.uid();
    // The server only delivers to the owner's room; this guards a socket that outlived a change of account.
    if (n.userId !== uid) return;
    const known = this.page.value().some(x => x.id === n.id);
    this.page.update(current => (known ? current : [n, ...current]), uid);
    if (!known && !n.isRead) this.unread.update(count => count + 1, uid);
  }

  /** The server's page, untouched: page 2 is page 2. */
  async getNotifications(page = 1, limit = 20): Promise<PaginatedResponse<Notification>> {
    const uid = this.uid();
    const res = toPaginated(await firstValueFrom(this.api.get<PaginatedDto<NotificationDto>>('/notifications', { page, limit })), toNotification);
    this.page.set(res.data, uid);
    return res;
  }

  async refreshUnreadCount(): Promise<number> {
    const uid = this.uid();
    const { count } = await firstValueFrom(this.api.get<{ count: number }>('/notifications/unread'));
    this.unread.set(count, uid);
    return count;
  }

  async markAsRead(id: string): Promise<void> {
    const uid = this.uid();
    const wasUnread = this.page.value().find(n => n.id === id)?.isRead === false;
    const updated = toNotification(await firstValueFrom(this.api.patch<NotificationDto>(`/notifications/${seg(id)}/read`)));
    this.page.update(current => upsertById(current, [updated]), uid);
    if (wasUnread) this.unread.update(count => Math.max(0, count - 1), uid);
  }

  async markAllAsRead(): Promise<void> {
    const uid = this.uid();
    await firstValueFrom(this.api.patch<{ updated: number }>('/notifications/read-all'));
    const now = new Date();
    this.page.update(current => current.map(n => (n.isRead ? n : { ...n, isRead: true, readAt: now })), uid);
    this.unread.set(0, uid);
  }

  async deleteNotification(id: string): Promise<void> {
    const uid = this.uid();
    const wasUnread = this.page.value().find(n => n.id === id)?.isRead === false;
    await firstValueFrom(this.api.del<void>(`/notifications/${seg(id)}`));
    this.page.update(current => current.filter(n => n.id !== id), uid);
    if (wasUnread) this.unread.update(count => Math.max(0, count - 1), uid);
  }

  getPreferences(): Promise<NotificationPreferencesDto> {
    return firstValueFrom(this.api.get<NotificationPreferencesDto>('/me/preferences'));
  }

  updatePreferences(patch: Partial<NotificationPreferencesDto>): Promise<NotificationPreferencesDto> {
    return firstValueFrom(this.api.patch<NotificationPreferencesDto>('/me/preferences', patch));
  }

  static getTypeIcon(type: NotificationType): string {
    const icons: Record<NotificationType, string> = {
      event_registration: 'event_available',
      event_reminder: 'schedule',
      event_cancelled: 'event_busy',
      event_updated: 'update',
      club_invitation: 'group_add',
      club_announcement: 'campaign',
      announcement_published: 'article',
      waitlist_promoted: 'arrow_upward',
      system: 'info',
    };
    return icons[type];
  }

  static getTypeColor(type: NotificationType): string {
    const colors: Record<NotificationType, string> = {
      event_registration: '#16a34a',    // green-600 - better contrast with white
      event_reminder: '#2563eb',        // blue-600 - better contrast with white
      event_cancelled: '#dc2626',       // red-600 - good contrast with white
      event_updated: '#ea580c',         // orange-600 - better contrast with white
      club_invitation: '#7c3aed',       // violet-600 - better contrast with white
      club_announcement: '#db2777',     // pink-600 - better contrast with white
      announcement_published: '#0891b2', // cyan-600 - better contrast with white
      waitlist_promoted: '#16a34a',     // green-600 - good contrast with white
      system: '#4b5563',                // gray-600 - better contrast with white
    };
    return colors[type];
  }
}