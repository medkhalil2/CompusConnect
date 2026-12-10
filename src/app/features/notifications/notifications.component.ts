import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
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
        <h1>Notifications</h1>
        <p class="subtitle">Stay updated with what's happening</p>
      </div>
      <div class="header-actions">
        @if (notificationService.unreadCount() > 0) {
          <button mat-raised-button color="primary" (click)="markAllRead()">
            <mat-icon>done_all</mat-icon>
            Mark All Read
          </button>
        }
      </div>
    </header>

    <mat-tab-group class="notifications-tabs" animationDuration="200ms">
      <mat-tab label="All ({{ notificationService.notifications().length }})">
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
                  <div class="notification-icon" [style.background-color]="getColor(notif.type)">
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
                      <span class="type-badge" [style.background-color]="getColor(notif.type)">
                        {{ getTypeLabel(notif.type) }}
                      </span>
                    </div>
                  </div>
                  <div class="notification-actions">
                    <button mat-icon-button [matMenuTriggerFor]="actionMenu" aria-label="Notification actions" (click)="$event.stopPropagation()">
                      <mat-icon>more_vert</mat-icon>
                    </button>
                    <mat-menu #actionMenu="matMenu">
                      <button mat-menu-item (click)="toggleRead(notif)">
                        <mat-icon>{{ notif.isRead ? 'mark_email_unread' : 'mark_email_read' }}</mat-icon>
                        <span>{{ notif.isRead ? 'Mark as unread' : 'Mark as read' }}</span>
                      </button>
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
                  <p>You're all caught up!</p>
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
                <div class="notification-icon" [style.background-color]="getColor(notif.type)">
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
                    <span class="type-badge" [style.background-color]="getColor(notif.type)">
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
                <p>You're all caught up!</p>
              </div>
            }
          </div>
        </div>
      </mat-tab>
    </mat-tab-group>
  </div>
  `,
  styles: [`
  .notifications-page {
    max-width: 800px;
    margin: 0 auto;
  }

  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 24px;
    margin-bottom: 24px;
    flex-wrap: wrap;
  }

  .page-header h1 {
    margin: 0 0 4px;
    font-size: 1.75rem;
    font-weight: 700;
  }

  .subtitle {
    margin: 0;
    color: #6b7280;
    font-size: 1rem;
  }

  .notifications-tabs {
    background: white;
    border-radius: 12px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  }

  ::ng-deep .notifications-tabs .mat-mdc-tab-header {
    background: #f9fafb;
    border-radius: 12px 12px 0 0;
  }

  ::ng-deep .notifications-tabs .mat-mdc-tab {
    min-width: 160px;
    height: 48px;
    font-weight: 500;
  }

  .tab-content {
    padding: 16px;
  }

  .notifications-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .notification-item {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 16px;
    border-radius: 12px;
    background: white;
    box-shadow: 0 1px 4px rgba(0,0,0,0.04);
    border: 1px solid #f3f4f6;
    transition: all 0.2s;
    cursor: pointer;
  }

  .notification-item:hover {
    box-shadow: 0 4px 12px rgba(0,0,0,0.08);
    border-color: #e5e7eb;
  }

  .notification-item.unread {
    background: #fef2f1;
    border-color: #fecaca;
  }

  .notification-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border-radius: 12px;
    color: white;
    flex-shrink: 0;
  }

  .notification-icon mat-icon {
    font-size: 22px;
    width: 22px;
    height: 22px;
  }

  .notification-content {
    flex: 1;
    min-width: 0;
  }

  .notification-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
    margin-bottom: 6px;
  }

  .notification-header h3 {
    margin: 0;
    font-size: 1rem;
    font-weight: 600;
    color: #1f2937;
  }

  .unread-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #BA342E;
    flex-shrink: 0;
    margin-top: 4px;
  }

  .notification-message {
    margin: 0 0 8px;
    font-size: 0.875rem;
    color: #4b5563;
    line-height: 1.5;
  }

  .notification-meta {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 0.75rem;
    color: #9ca3af;
  }

  .type-badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 10px;
    font-size: 0.625rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: white;
  }

  .notification-actions {
    flex-shrink: 0;
  }

  .notification-actions button {
    color: #9ca3af;
  }

  .notification-actions button:hover {
    background: #f3f4f6;
    color: #374151;
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 64px 32px;
    text-align: center;
    color: #9ca3af;
  }

  .empty-state mat-icon {
    font-size: 64px;
    width: 64px;
    height: 64px;
    margin-bottom: 16px;
    opacity: 0.5;
  }

  .empty-state h3 {
    margin: 0 0 8px;
    font-size: 1.125rem;
    color: #374151;
  }

  .empty-state p {
    margin: 0;
    font-size: 0.875rem;
  }

  .loading-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 64px;
    gap: 16px;
    color: #6b7280;
  }

  @media (max-width: 640px) {
    .tab-content {
      padding: 12px;
    }

    .notification-item {
      padding: 12px;
    }

    .notification-icon {
      width: 40px;
      height: 40px;
    }

    .notification-header h3 {
      font-size: 0.9375rem;
    }
  }
  `],
})
export class NotificationsComponent implements OnInit {
  auth = inject(AuthService);
  notificationService = inject(NotificationService);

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
      // The service returns all notifications, we paginate client-side for demo
      this.totalCount.set(response.total);
      this.totalPages.set(response.totalPages);
    } finally {
      this.isLoading.set(false);
    }
  }

  onPageChange(event: PageEvent): void {
    this.currentPage.set(event.pageIndex + 1);
    this.pageSize.set(event.pageSize);
    this.loadNotifications();
  }

  paginatedNotifications = computed(() => {
    const all = this.notificationService.recentNotifications();
    const start = (this.currentPage() - 1) * this.pageSize();
    return all.slice(start, start + this.pageSize());
  });

  unreadNotifications = computed(() => this.notificationService.unreadNotifications());

  async markAllRead(): Promise<void> {
    await this.notificationService.markAllAsRead();
  }

  async toggleRead(notif: Notification): Promise<void> {
    if (notif.isRead) {
      // For demo, we don't have unread API, but we could add it
      return;
    }
    await this.notificationService.markAsRead(notif.id);
  }

  async deleteNotification(notif: Notification): Promise<void> {
    await this.notificationService.deleteNotification(notif.id);
  }

  handleClick(notif: Notification): void {
    if (!notif.isRead) {
      this.notificationService.markAsRead(notif.id);
    }
    if (notif.data?.['action'] === 'view_event' && notif.data?.['eventId']) {
      // Router navigation handled by routerLink in parent
    } else if (notif.data?.['action'] === 'view_announcement' && notif.data?.['announcementId']) {
      // Router navigation
    } else if (notif.data?.['action'] === 'view_announcements') {
      // Router navigation
    }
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
      event_registration: 'Event Registration',
      event_reminder: 'Event Reminder',
      event_cancelled: 'Event Cancelled',
      event_updated: 'Event Updated',
      club_invitation: 'Club Invitation',
      club_announcement: 'Club Announcement',
      announcement_published: 'Announcement',
      waitlist_promoted: 'Waitlist Promoted',
      system: 'System',
    };
    return labels[type];
  }
}