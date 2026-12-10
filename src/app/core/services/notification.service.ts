import { Injectable, signal, computed, effect, OnDestroy } from '@angular/core';
import { Notification, NotificationType, PaginatedResponse } from '../models';
import { MOCK_NOTIFICATIONS, MOCK_CURRENT_USER, simulateApiCall, paginate } from './mock-data';

@Injectable({ providedIn: 'root' })
export class NotificationService implements OnDestroy {
  private _notifications = signal<Notification[]>(MOCK_NOTIFICATIONS);
  
  /** Simulated real-time connection (for prototype, just periodic check) */
  private realtimeInterval?: number;

  readonly notifications = computed(() => this._notifications());
  
  readonly unreadNotifications = computed(() => 
    this._notifications().filter(n => !n.isRead)
  );
  
  readonly unreadCount = computed(() => this.unreadNotifications().length);
  
  readonly recentNotifications = computed(() => 
    [...this._notifications()]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 20)
  );

  constructor() {
    // Simulate real-time notifications for demo
    effect(() => {
      clearInterval(this.realtimeInterval);
      this.realtimeInterval = window.setInterval(() => this.simulateRealtime(), 30000);
    });
  }

  ngOnDestroy(): void {
    clearInterval(this.realtimeInterval);
  }

  async getNotifications(page = 1, limit = 20): Promise<PaginatedResponse<Notification>> {
    await simulateApiCall(void 0);
    
    const sorted = [...this._notifications()]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    
    return paginate(sorted, page, limit);
  }

  async getUnreadNotifications(): Promise<Notification[]> {
    await simulateApiCall(void 0);
    return this.unreadNotifications();
  }

  async markAsRead(id: string): Promise<void> {
    await simulateApiCall(void 0, 50);
    this._notifications.update(notifs => notifs.map(n => 
      n.id === id ? { ...n, isRead: true, readAt: new Date() } : n
    ));
  }

  async markAllAsRead(): Promise<void> {
    await simulateApiCall(void 0, 100);
    this._notifications.update(notifs => notifs.map(n => 
      n.isRead ? n : { ...n, isRead: true, readAt: new Date() }
    ));
  }

  async deleteNotification(id: string): Promise<void> {
    await simulateApiCall(void 0, 50);
    this._notifications.update(notifs => notifs.filter(n => n.id !== id));
  }

  async createNotification(notification: Omit<Notification, 'id' | 'createdAt' | 'isRead' | 'readAt'>): Promise<Notification> {
    await simulateApiCall(void 0);
    
    const newNotification: Notification = {
      ...notification,
      id: 'notif-' + Date.now(),
      isRead: false,
      createdAt: new Date(),
    };
    
    this._notifications.update(notifs => [newNotification, ...notifs]);
    return newNotification;
  }

  /** Simulate real-time notification (for demo) */
  private simulateRealtime(): void {
    const demoNotifications: Omit<Notification, 'id' | 'createdAt' | 'isRead' | 'readAt'>[] = [
      {
        userId: MOCK_CURRENT_USER.id,
        type: 'announcement_published',
        title: 'New Announcement',
        message: 'A new global announcement has been posted.',
        data: { action: 'view_announcements' },
      },
      {
        userId: MOCK_CURRENT_USER.id,
        type: 'event_reminder',
        title: 'Event Starting Soon',
        message: 'React Workshop starts in 1 hour!',
        data: { eventId: 'evt-4', action: 'view_event' },
      },
    ];
    
    // 10% chance to add a notification
    if (Math.random() < 0.1) {
      const notif = demoNotifications[Math.floor(Math.random() * demoNotifications.length)];
      this.createNotification(notif);
    }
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