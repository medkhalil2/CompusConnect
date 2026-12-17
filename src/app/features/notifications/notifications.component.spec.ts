import { signal, WritableSignal } from '@angular/core';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Router, provideRouter } from '@angular/router';
import { NotificationsComponent } from './notifications.component';
import { NotificationService } from '../../core/services/notification.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { Notification } from '../../core/models';

function note(id: string, over: Partial<Notification> = {}): Notification {
  return {
    id,
    userId: 'u1',
    type: 'system',
    title: `Title ${id}`,
    message: `Message ${id}`,
    isRead: true,
    createdAt: new Date(),
    ...over,
  };
}

describe('NotificationsComponent', () => {
  let fixture: ComponentFixture<NotificationsComponent>;
  let component: NotificationsComponent;
  let el: HTMLElement;
  let list: WritableSignal<Notification[]>;
  let service: {
    notifications: () => Notification[];
    unreadNotifications: () => Notification[];
    unreadCount: () => number;
    getNotifications: jest.Mock;
    markAsRead: jest.Mock;
    markAllAsRead: jest.Mock;
    deleteNotification: jest.Mock;
  };
  let toast: { success: jest.Mock; error: jest.Mock };
  let navigate: jest.SpyInstance;

  const pages: Record<number, Notification[]> = {
    1: [note('p1a'), note('p1b')],
    2: [note('p2a'), note('p2b')],
  };

  beforeEach(async () => {
    list = signal<Notification[]>([]);
    service = {
      notifications: list,
      unreadNotifications: () => list().filter(n => !n.isRead),
      unreadCount: () => list().filter(n => !n.isRead).length,
      getNotifications: jest.fn(async (page: number, limit: number) => {
        list.set(pages[page] ?? []);
        return { data: pages[page] ?? [], total: 4, page, limit, totalPages: 2 };
      }),
      markAsRead: jest.fn().mockResolvedValue(undefined),
      markAllAsRead: jest.fn().mockResolvedValue(undefined),
      deleteNotification: jest.fn().mockResolvedValue(undefined),
    };
    toast = { success: jest.fn(), error: jest.fn() };
    await TestBed.configureTestingModule({
      imports: [NotificationsComponent],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: NotificationService, useValue: service },
        { provide: AuthService, useValue: {} },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();
    navigate = jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(NotificationsComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('page 2 renders the second page of results', async () => {
    expect(el.textContent).toContain('Title p1a');

    component.onPageChange({ pageIndex: 1, pageSize: 20, length: 4 });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(service.getNotifications).toHaveBeenLastCalledWith(2, 20);
    expect(el.textContent).toContain('Title p2a');
    expect(el.textContent).toContain('Title p2b');
    expect(el.textContent).not.toContain('Title p1a');
  });

  describe('clicking a notification', () => {
    it('opens the linked event', async () => {
      await component.handleClick(note('n', { data: { eventId: 'evt1' } }));
      expect(navigate).toHaveBeenCalledWith(['/events', 'evt1']);
    });

    it('opens the linked announcement, even when it also names a club', async () => {
      await component.handleClick(note('n', { data: { announcementId: 'a1', clubId: 'c1' } }));
      expect(navigate).toHaveBeenCalledWith(['/announcements', 'a1']);
    });

    it('opens the linked club', async () => {
      await component.handleClick(note('n', { data: { clubId: 'c1', status: 'approved' } }));
      expect(navigate).toHaveBeenCalledWith(['/clubs', 'c1']);
    });

    it('goes nowhere when the notification links to nothing', async () => {
      await component.handleClick(note('n'));
      expect(navigate).not.toHaveBeenCalled();
    });

    it('marks an unread notification read', async () => {
      await component.handleClick(note('n', { isRead: false, data: { eventId: 'e' } }));
      expect(service.markAsRead).toHaveBeenCalledWith('n');
    });
  });

  it('handles a rejected service call without an unhandled rejection', async () => {
    const failure = { error: { message: 'Server said no' } };
    service.markAsRead.mockRejectedValue(failure);
    service.markAllAsRead.mockRejectedValue(failure);
    service.deleteNotification.mockRejectedValue(failure);
    service.getNotifications.mockRejectedValue(failure);

    await expect(component.handleClick(note('n', { isRead: false, data: { eventId: 'e' } }))).resolves.toBeUndefined();
    await expect(component.markAllRead()).resolves.toBeUndefined();
    await expect(component.toggleRead(note('n', { isRead: false }))).resolves.toBeUndefined();
    await expect(component.deleteNotification(note('n'))).resolves.toBeUndefined();
    await expect(component.loadNotifications()).resolves.toBeUndefined();

    expect(toast.error).toHaveBeenCalledTimes(5);
    expect(toast.error).toHaveBeenCalledWith(expect.any(String), 'Server said no');
    // Opening the notification still takes the user where it points.
    expect(navigate).toHaveBeenCalledWith(['/events', 'e']);
  });
});
