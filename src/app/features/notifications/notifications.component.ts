import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTabsModule } from '@angular/material/tabs';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { ToastService } from '../../core/services/toast.service';
import { apiErrorMessage } from '../../core/api/error-message';
import { Notification, NotificationType } from '../../core/models';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatMenuModule,
    MatDividerModule,
    MatProgressSpinnerModule,
    MatPaginatorModule,
    MatTabsModule,
  ],
  template: `
  <div class="notifications-page">
    <header class="page-header">
      <div>
        <h1>Your<br><em>notifications</em></h1>
        <p class="subtitle">Stay updated with what's happening</p>
      </div>
      <div class="header-actions">
        @if (notificationService.unreadCount() > 0) {
          <button mat-raised-button color="primary" (click)="markAllRead()">
            <mat-icon>done_all</mat-icon>
            Mark all read
          </button>
        }
      </div>
    </header>

    <mat-tab-group class="notifications-tabs" animationDuration="200ms">
      <mat-tab label="All ({{ totalCount() }})">
        <div class="tab-content">
          @if (isLoading()) {
            <div class="loading-state">
              <mat-spinner diameter="40"></mat-spinner>
              <p>Loading notifications...</p>
            </div>
          } @else {
            <div class="notifications-list">
              @for (notif of paginatedNotifications(); track notif.id) {
                <article
                  class="notification-item"
                  [class.unread]="!notif.isRead"
                  (click)="handleClick(notif)"
                  (keydown.enter)="handleClick(notif)"
                  (keydown.space)="handleClick(notif); $event.preventDefault()"
                  role="button"
                  tabindex="0"
                >
                  <div class="notification-icon" [class.hot]="notif.type === 'event_cancelled'">
                    <mat-icon>{{ getIcon(notif.type) }}</mat-icon>
                  </div>
                  <div class="notification-content">
                    <div class="notification-header">
                      <h3>{{ notif.title }}</h3>
                      @if (!notif.isRead) {
                        <span class="unread-dot" aria-label="Unread"></span>
                      }
                    </div>
                    <p class="notification-message">{{ notif.message }}</p>
                    <div class="notification-meta">
                      <span>{{ formatTime(notif.createdAt) }}</span>
                      <span class="type-badge" [class.hot]="notif.type === 'event_cancelled'">
                        {{ getTypeLabel(notif.type) }}
                      </span>
                    </div>
                  </div>
                  <div class="notification-actions">
                    <button mat-icon-button [matMenuTriggerFor]="actionMenu" aria-label="Notification actions" (click)="$event.stopPropagation()">
                      <mat-icon>more_vert</mat-icon>
                    </button>
                    <mat-menu #actionMenu="matMenu">
                      @if (!notif.isRead) {
                        <button mat-menu-item (click)="toggleRead(notif)">
                          <mat-icon>mark_email_read</mat-icon>
                          <span>Mark as read</span>
                        </button>
                      }
                      <button mat-menu-item (click)="deleteNotification(notif)">
                        <mat-icon>delete</mat-icon>
                        <span>Delete</span>
                      </button>
                    </mat-menu>
                  </div>
                </article>
              } @empty {
                <div class="empty-state">
                  <mat-icon>notifications_none</mat-icon>
                  <h3>No notifications</h3>
                  <p>You're all caught up.</p>
                </div>
              }
            </div>

            @if (totalPages() > 1) {
              <mat-paginator 
                [length]="totalCount()"
                [pageSize]="pageSize()"
                [pageIndex]="currentPage() - 1"
                [pageSizeOptions]="[20, 50, 100]"
                (page)="onPageChange($event)"
                showFirstLastButtons
                aria-label="Select page">
              </mat-paginator>
            }
          }
        </div>
      </mat-tab>

      <mat-tab label="Unread ({{ notificationService.unreadCount() }})">
        <div class="tab-content">
          <div class="notifications-list">
            @for (notif of unreadNotifications(); track notif.id) {
              <article
                class="notification-item unread"
                (click)="handleClick(notif)"
                (keydown.enter)="handleClick(notif)"
                (keydown.space)="handleClick(notif); $event.preventDefault()"
                role="button"
                tabindex="0"
              >
                <div class="notification-icon" [class.hot]="notif.type === 'event_cancelled'">
                  <mat-icon>{{ getIcon(notif.type) }}</mat-icon>
                </div>
                <div class="notification-content">
                  <div class="notification-header">
                    <h3>{{ notif.title }}</h3>
                    <span class="unread-dot" aria-label="Unread"></span>
                  </div>
                  <p class="notification-message">{{ notif.message }}</p>
                  <div class="notification-meta">
                    <span>{{ formatTime(notif.createdAt) }}</span>
                    <span class="type-badge" [class.hot]="notif.type === 'event_cancelled'">
                      {{ getTypeLabel(notif.type) }}
                    </span>
                  </div>
                </div>
                <div class="notification-actions">
                  <button mat-icon-button (click)="$event.stopPropagation(); toggleRead(notif)" matTooltip="Mark as read">
                    <mat-icon>mark_email_read</mat-icon>
                  </button>
                </div>
              </article>
            } @empty {
              <div class="empty-state">
                <mat-icon>notifications_active</mat-icon>
                <h3>No unread notifications</h3>
                <p>You're all caught up.</p>
              </div>
            }
          </div>
        </div>
      </mat-tab>
    </mat-tab-group>
  </div>
  `,
  styles: [`
  :host { display: block; font-family: var(--font-body); }
  .notifications-page { max-width: 840px; margin: 0 auto; padding: 24px 24px 64px; color: var(--ink); }
  .page-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; margin-bottom: 24px; flex-wrap: wrap; }
  .page-header h1 {
    margin: 0 0 12px; font-family: var(--font-display); font-weight: 800; text-transform: uppercase;
    line-height: 0.86; font-size: clamp(48px, 7vw, 88px); color: var(--ink);
  }
  .page-header h1 em { font-style: normal; color: var(--hot); }
  .subtitle { margin: 0; color: var(--mute); font-size: 15px; }
  .page-header button { min-height: 40px; }

  .notifications-tabs { background: var(--bg-card); border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
  ::ng-deep .notifications-tabs .mat-mdc-tab-header { background: transparent; border-bottom: 1px solid var(--line); }
  ::ng-deep .notifications-tabs .mat-mdc-tab { min-width: 140px; height: 48px; font-weight: 600; }
  ::ng-deep .notifications-tabs .mat-mdc-tab .mdc-tab__text-label { color: var(--mute); }
  ::ng-deep .notifications-tabs .mat-mdc-tab.mdc-tab--active .mdc-tab__text-label { color: var(--ink); }
  ::ng-deep .notifications-tabs .mdc-tab-indicator__content--underline { border-color: var(--hot) !important; }
  .tab-content { padding: 16px; }
  .notifications-list { display: flex; flex-direction: column; gap: 8px; }

  .notification-item {
    display: flex; align-items: flex-start; gap: 12px; padding: 16px; cursor: pointer;
    border-radius: 12px; background: var(--bg-page); border: 1px solid var(--line); border-left: 3px solid var(--line);
    transition: border-color 0.2s;
  }
  .notification-item:hover { border-color: var(--hot); }
  .notification-item.unread { border-left-color: #9E1B32; background: var(--bg-card); }
  .notification-item:focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }

  .notification-icon {
    display: flex; align-items: center; justify-content: center; width: 40px; height: 40px; flex-shrink: 0;
    border-radius: 8px; border: 1px solid var(--line); color: var(--mute);
  }
  .notification-icon.hot { border-color: var(--hot); color: var(--hot); }
  .notification-icon mat-icon { font-size: 22px; width: 22px; height: 22px; }
  .notification-content { flex: 1; min-width: 0; }
  .notification-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 4px; }
  .notification-header h3 { margin: 0; font-size: 16px; font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }
  .unread-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--hot); flex-shrink: 0; margin-top: 7px; }
  .notification-message { margin: 0 0 8px; font-size: 14px; color: var(--mute); line-height: 1.5; overflow-wrap: anywhere; }
  .notification-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 12px; font-size: 13px; color: var(--mute); }
  .type-badge { display: inline-block; padding: 1px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; border: 1px solid var(--line); color: var(--mute); }
  .type-badge.hot { border-color: var(--hot); color: var(--hot); }
  .notification-actions { flex-shrink: 0; }
  .notification-actions button { color: var(--mute); }
  .notification-actions button:hover { color: var(--ink); }

  .empty-state { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 64px 24px; text-align: center; color: var(--mute); }
  .empty-state mat-icon { font-size: 48px; width: 48px; height: 48px; margin-bottom: 12px; }
  .empty-state h3 { margin: 0 0 8px; font-size: 18px; color: var(--ink); }
  .empty-state p { margin: 0; }
  .loading-state { display: flex; flex-direction: column; align-items: center; padding: 64px; gap: 16px; color: var(--mute); }
  mat-paginator { background: transparent; }

  @media (prefers-reduced-motion: reduce) { .notification-item { transition: none; } }
  @media (max-width: 640px) {
    .notifications-page { padding: 16px 16px 48px; }
    .tab-content { padding: 12px; }
    .notification-item { padding: 12px; }
  }
  `],
})
export class NotificationsComponent implements OnInit {
  auth = inject(AuthService);
  notificationService = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  currentPage = signal(1);
  pageSize = signal(20);
  totalCount = signal(0);
  totalPages = signal(0);
  isLoading = signal(false);

  ngOnInit(): void {
    this.loadNotifications();
  }

  async loadNotifications(): Promise<void> {
    this.isLoading.set(true);
    try {
      const response = await this.notificationService.getNotifications(this.currentPage(), this.pageSize());
      // The service holds exactly the server's page; nothing is sliced client-side.
      this.totalCount.set(response.total);
      this.totalPages.set(response.totalPages);
    } catch (err) {
      this.toast.error('Could not load notifications', apiErrorMessage(err, 'The server could not be reached.'));
    } finally {
      this.isLoading.set(false);
    }
  }

  onPageChange(event: PageEvent): void {
    this.currentPage.set(event.pageIndex + 1);
    this.pageSize.set(event.pageSize);
    void this.loadNotifications();
  }

  paginatedNotifications = computed(() => this.notificationService.notifications());

  unreadNotifications = computed(() => this.notificationService.unreadNotifications());

  async markAllRead(): Promise<void> {
    try {
      await this.notificationService.markAllAsRead();
    } catch (err) {
      this.toast.error('Could not mark notifications as read', apiErrorMessage(err));
    }
  }

  /** Marks one notification read. Reading is one-way: the server has no "unread" operation. */
  async toggleRead(notif: Notification): Promise<void> {
    if (notif.isRead) return;
    try {
      await this.notificationService.markAsRead(notif.id);
    } catch (err) {
      this.toast.error('Could not mark the notification as read', apiErrorMessage(err));
    }
  }

  async deleteNotification(notif: Notification): Promise<void> {
    try {
      await this.notificationService.deleteNotification(notif.id);
    } catch (err) {
      this.toast.error('Could not delete the notification', apiErrorMessage(err));
    }
  }

  /** Opens what the notification is about. The server attaches `eventId`, `announcementId` or `clubId`. */
  async handleClick(notif: Notification): Promise<void> {
    const marked = this.toggleRead(notif);
    const route = this.linkFor(notif);
    if (route) await this.router.navigate(route);
    await marked;
  }

  /** An announcement that belongs to a club carries both ids; the announcement is the more specific target. */
  private linkFor(notif: Notification): string[] | null {
    const id = (key: string): string | null => {
      const value = notif.data?.[key];
      return typeof value === 'string' && value ? value : null;
    };
    const eventId = id('eventId');
    if (eventId) return ['/events', eventId];
    const announcementId = id('announcementId');
    if (announcementId) return ['/announcements', announcementId];
    const clubId = id('clubId');
    if (clubId) return ['/clubs', clubId];
    return null;
  }

  formatTime(date: Date): string {
    const now = new Date();
    const diff = now.getTime() - new Date(date).getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  getIcon(type: NotificationType): string {
    return NotificationService.getTypeIcon(type);
  }

  getColor(type: NotificationType): string {
    return NotificationService.getTypeColor(type);
  }

  getTypeLabel(type: NotificationType): string {
    const labels: Record<NotificationType, string> = {
      event_registration: 'Event registration',
      event_reminder: 'Event reminder',
      event_cancelled: 'Event cancelled',
      event_updated: 'Event updated',
      club_invitation: 'Club invitation',
      club_announcement: 'Club announcement',
      announcement_published: 'Announcement',
      waitlist_promoted: 'Waitlist promoted',
      system: 'System',
    };
    return labels[type];
  }
}