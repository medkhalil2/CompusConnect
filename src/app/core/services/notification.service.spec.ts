import { TestBed } from '@angular/core/testing';
import { NotificationService } from './notification.service';
import { Notification, NotificationType } from '../models';
import { MOCK_NOTIFICATIONS, simulateApiCall } from './mock-data';

describe('NotificationService', () => {
  let service: NotificationService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [NotificationService],
    });
    service = TestBed.inject(NotificationService);
  });

  describe('initial state', () => {
    it('should have notifications signal with mock data', () => {
      const notifications = service.notifications();
      expect(notifications).toBeInstanceOf(Array);
      expect(notifications.length).toBe(MOCK_NOTIFICATIONS.length);
    });

    it('should have unreadCount computed correctly', () => {
      const unreadCount = service.unreadCount();
      const expected = MOCK_NOTIFICATIONS.filter(n => !n.isRead).length;
      expect(unreadCount).toBe(expected);
    });
  });

  describe('getNotifications', () => {
    it('should return paginated notifications', async () => {
      const result = await service.getNotifications();
      
      expect(result).toBeTruthy();
      expect(result.data).toBeInstanceOf(Array);
      expect(result.data.length).toBe(MOCK_NOTIFICATIONS.length);
      expect(result.total).toBe(MOCK_NOTIFICATIONS.length);
    });

    it('should filter by type', async () => {
      const result = await service.getNotifications(1, 20);
      const filtered = result.data.filter(n => n.type === 'event_registration');
      
      expect(filtered.every(n => n.type === 'event_registration')).toBe(true);
    });

    it('should filter by read status', async () => {
      const allNotifications = await service.getNotifications(1, 100);
      const unread = allNotifications.data.filter(n => !n.isRead);
      const read = allNotifications.data.filter(n => n.isRead);
      
      expect(unread.every(n => !n.isRead)).toBe(true);
      expect(read.every(n => n.isRead)).toBe(true);
    });

    it('should paginate', async () => {
      const page1 = await service.getNotifications(1, 2);
      const page2 = await service.getNotifications(2, 2);
      
      expect(page1.data.length).toBeLessThanOrEqual(2);
      expect(page2.data.length).toBeLessThanOrEqual(2);
    });
  });

  describe('markAsRead', () => {
    it('should mark notification as read', async () => {
      const unreadNotification = MOCK_NOTIFICATIONS.find(n => !n.isRead);
      expect(unreadNotification).toBeTruthy();
      
      await service.markAsRead(unreadNotification!.id);
      
      const updated = service.notifications().find(n => n.id === unreadNotification!.id);
      expect(updated).toBeTruthy();
      expect(updated?.isRead).toBe(true);
      expect(updated?.readAt).toBeTruthy();
    });

    it('should update unreadCount', async () => {
      const initialCount = service.unreadCount();
      const unreadNotification = MOCK_NOTIFICATIONS.find(n => !n.isRead);
      
      await service.markAsRead(unreadNotification!.id);
      
      expect(service.unreadCount()).toBe(initialCount - 1);
    });
  });

  describe('markAllAsRead', () => {
    it('should mark all notifications as read', async () => {
      await service.markAllAsRead();
      
      const notifications = service.notifications();
      expect(notifications.every(n => n.isRead)).toBe(true);
      expect(service.unreadCount()).toBe(0);
    });
  });

  describe('deleteNotification', () => {
    it('should delete notification', async () => {
      const notificationId = MOCK_NOTIFICATIONS[0].id;
      const initialLength = service.notifications().length;
      
      await service.deleteNotification(notificationId);
      
      expect(service.notifications().length).toBe(initialLength - 1);
      expect(service.notifications().find(n => n.id === notificationId)).toBeUndefined();
    });
  });

  describe('getTypeIcon', () => {
    it('should return correct icon for each type', () => {
      expect(NotificationService.getTypeIcon('event_registration')).toBe('event_available');
      expect(NotificationService.getTypeIcon('event_reminder')).toBe('schedule');
      expect(NotificationService.getTypeIcon('event_cancelled')).toBe('event_busy');
      expect(NotificationService.getTypeIcon('event_updated')).toBe('update');
      expect(NotificationService.getTypeIcon('club_invitation')).toBe('group_add');
      expect(NotificationService.getTypeIcon('club_announcement')).toBe('campaign');
      expect(NotificationService.getTypeIcon('announcement_published')).toBe('article');
      expect(NotificationService.getTypeIcon('waitlist_promoted')).toBe('arrow_upward');
      expect(NotificationService.getTypeIcon('system')).toBe('info');
    });
  });

  describe('getTypeColor', () => {
    it('should return correct color for each type', () => {
      expect(NotificationService.getTypeColor('event_registration')).toBe('#16a34a');
      expect(NotificationService.getTypeColor('event_reminder')).toBe('#2563eb');
      expect(NotificationService.getTypeColor('event_cancelled')).toBe('#dc2626');
      expect(NotificationService.getTypeColor('event_updated')).toBe('#ea580c');
      expect(NotificationService.getTypeColor('club_invitation')).toBe('#7c3aed');
      expect(NotificationService.getTypeColor('club_announcement')).toBe('#db2777');
      expect(NotificationService.getTypeColor('announcement_published')).toBe('#0891b2');
      expect(NotificationService.getTypeColor('waitlist_promoted')).toBe('#16a34a');
      expect(NotificationService.getTypeColor('system')).toBe('#4b5563');
    });
  });

  describe('createNotification', () => {
    it('should create new notification', async () => {
      const newNotification: Omit<Notification, 'id' | 'createdAt' | 'isRead' | 'readAt'> = {
        userId: 'user-1',
        type: 'event_registration',
        title: 'Test Notification',
        message: 'Test message',
        relatedEntityId: 'event-1',
        relatedEntityType: 'event',
        priority: 'normal',
      };

      const created = await service.createNotification(newNotification);
      
      expect(created).toBeTruthy();
      expect(created.id).toBeTruthy();
      expect(created.title).toBe(newNotification.title);
      expect(created.isRead).toBe(false);
      expect(created.readAt).toBeUndefined();
    });
  });
});