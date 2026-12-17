import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeaderComponent } from './header.component';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { Router, provideRouter } from '@angular/router';
import { MatMenuModule } from '@angular/material/menu';
import { MatBadgeModule } from '@angular/material/badge';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { signal } from '@angular/core';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let authService: Partial<AuthService>;
  let notificationService: Partial<NotificationService>;
  let navigate: jest.SpyInstance;

  beforeEach(async () => {
    authService = {
      logout: jest.fn(),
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
      unreadCount: signal(3),
    };
    
    await TestBed.configureTestingModule({
      imports: [
        HeaderComponent,
        MatMenuModule,
        MatBadgeModule,
        MatDividerModule,
        MatTooltipModule,
        NoopAnimationsModule,
      ],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: NotificationService, useValue: notificationService },
        // A real router: the template's routerLink/routerLinkActive need
        // ActivatedRoute and router.events, which a bare stub cannot supply.
        provideRouter([]),
      ],
    }).compileComponents();

    navigate = jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should expose the signed-in user and a role label', () => {
    // The name itself renders inside the profile mat-menu, which is only
    // attached to the DOM once opened, so assert on the bound state.
    expect(component.currentUser()?.firstName).toBe('Test');
    expect(component.currentUser()?.lastName).toBe('User');
    expect(component.userRoleLabel()).toBe('Student');
  });

  it('should label faculty and administrators by their platform role only', () => {
    const role = authService.userRole as unknown as ReturnType<typeof signal>;
    role.set('faculty');
    expect(component.userRoleLabel()).toBe('Faculty');
    role.set('admin');
    expect(component.userRoleLabel()).toBe('System Administrator');
  });

  it('should call auth.logout and navigate on signOut', () => {
    component.signOut();
    
    expect(authService.logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  it('should navigate on search with query', () => {
    component.searchQuery = 'hackathon';
    component.onSearch();
    
    // The events page reads the `q` query param, so the header must emit `q`.
    expect(navigate).toHaveBeenCalledWith(['/events'], { queryParams: { q: 'hackathon' } });
  });

  it('should not navigate on empty search', () => {
    component.searchQuery = '';
    component.onSearch();
    
    expect(navigate).not.toHaveBeenCalled();
  });

  it('should not hijack keys other than the "/" search shortcut', () => {
    const event = new KeyboardEvent('keydown', { key: 'Escape' });
    const preventDefault = jest.spyOn(event, 'preventDefault');

    component.onKeydown(event);

    expect(preventDefault).not.toHaveBeenCalled();
  });

  it('should focus the search input on the "/" shortcut', () => {
    const input = fixture.nativeElement.querySelector('.header-search-wrapper input') as HTMLInputElement;
    expect(input).toBeTruthy();

    const event = new KeyboardEvent('keydown', { key: '/' });
    const preventDefault = jest.spyOn(event, 'preventDefault');

    component.onKeydown(event);

    expect(preventDefault).toHaveBeenCalled();
  });
});