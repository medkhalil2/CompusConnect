import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SidenavComponent } from './sidenav.component';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { provideRouter } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatBadgeModule } from '@angular/material/badge';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { signal } from '@angular/core';

describe('SidenavComponent', () => {
  let component: SidenavComponent;
  let fixture: ComponentFixture<SidenavComponent>;
  let authService: Partial<AuthService>;
  let notificationService: Partial<NotificationService>;

  beforeEach(async () => {
    authService = {
      currentUser: signal({
        id: '1',
        email: 'test@episup.edu',
        firstName: 'Test',
        lastName: 'User',
        role: 'student',
        avatarUrl: '',
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
      isAuthenticated: signal(true),
      userRole: signal('student'),
      isStudent: signal(true),
      isClubAdmin: signal(false),
      isFaculty: signal(false),
      isAdmin: signal(false),
      isStaff: signal(false),
    } as unknown as Partial<AuthService>;

    notificationService = {
      unreadCount: signal(2),
    };

    await TestBed.configureTestingModule({
      imports: [
        SidenavComponent,
        MatSidenavModule,
        MatListModule,
        MatIconModule,
        MatButtonModule,
        MatDividerModule,
        MatExpansionModule,
        MatBadgeModule,
        NoopAnimationsModule,
      ],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: NotificationService, useValue: notificationService },
        // A real router: routerLink/routerLinkActive in the template need
        // ActivatedRoute and router.events, which a bare stub cannot supply.
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SidenavComponent);
    component = fixture.componentInstance;
    // `opened` is a required signal input and must be set through the
    // component ref, not reassigned on the instance.
    fixture.componentRef.setInput('opened', true);

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should emit openedChange false on close', () => {
    const emitSpy = jest.spyOn(component.openedChange, 'emit');

    component.close();

    expect(emitSpy).toHaveBeenCalledWith(false);
  });

  it('should return correct role labels', () => {
    expect(component.getRoleLabel('student')).toBe('Student');
    expect(component.getRoleLabel('club_admin')).toBe('Club Admin');
    expect(component.getRoleLabel('faculty')).toBe('Faculty');
    expect(component.getRoleLabel('admin')).toBe('Administrator');
  });

  it('should fall back to a generic label instead of leaking a raw role', () => {
    expect(component.getRoleLabel('unknown')).toBe('User');
    expect(component.getRoleLabel(undefined)).toBe('User');
  });

  it('should return correct notification icons', () => {
    expect(component.getNotificationIcon('event_registration')).toBe('event_available');
    expect(component.getNotificationIcon('event_reminder')).toBe('schedule');
    expect(component.getNotificationIcon('club_invitation')).toBe('group_add');
    expect(component.getNotificationIcon('system')).toBe('info');
  });

  it('should return correct notification colors', () => {
    expect(component.getNotificationColor('event_registration')).toBe('#16a34a');
    expect(component.getNotificationColor('event_cancelled')).toBe('#dc2626');
    expect(component.getNotificationColor('system')).toBe('#4b5563');
  });
});
