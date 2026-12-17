import { signal } from '@angular/core';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { HttpErrorResponse } from '@angular/common/http';
import { MatSnackBar } from '@angular/material/snack-bar';
import { SettingsComponent } from './settings.component';
import { AuthService } from '../../core/services/auth.service';
import { EventService } from '../../core/services/event.service';
import { ClubService } from '../../core/services/club.service';
import { NotificationService } from '../../core/services/notification.service';
import { downloadFile } from '../../core/services/download';
import { Club, Event, Notification, User } from '../../core/models';

jest.mock('../../core/services/download', () => ({ downloadFile: jest.fn() }));

const user: User = {
  id: 'u1',
  email: 'ada@episup.edu',
  firstName: 'Ada',
  lastName: 'Lovelace',
  role: 'student',
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
};

const PREFS = {
  emailAll: true,
  emailEventReminders: false,
  emailClubAnnouncements: true,
  emailWaitlist: true,
  emailDigest: false,
  pushEnabled: false,
};

function apiError(status: number, code: string, message: string): HttpErrorResponse {
  return new HttpErrorResponse({ status, error: { code, message } });
}

describe('SettingsComponent', () => {
  let fixture: ComponentFixture<SettingsComponent>;
  let component: SettingsComponent;
  let snackOpen: jest.SpyInstance;
  let auth: { currentUser: () => User; changePassword: jest.Mock; deleteAccount: jest.Mock };
  let notifications: { getPreferences: jest.Mock; updatePreferences: jest.Mock; getNotifications: jest.Mock };
  let events: { loadMyRegistrations: jest.Mock; myRegistrations: () => Event[] };
  let clubs: { getMyClubs: jest.Mock };

  const lastSnack = (): string => String(snackOpen.mock.calls.at(-1)?.[0]);

  beforeEach(async () => {
    (downloadFile as jest.Mock).mockClear();
    auth = {
      currentUser: signal(user),
      changePassword: jest.fn().mockResolvedValue(undefined),
      deleteAccount: jest.fn().mockResolvedValue(undefined),
    };
    notifications = {
      getPreferences: jest.fn().mockResolvedValue(PREFS),
      updatePreferences: jest.fn(async (p: object) => ({ ...PREFS, ...p })),
      getNotifications: jest.fn(),
    };
    events = {
      loadMyRegistrations: jest.fn().mockResolvedValue([]),
      myRegistrations: () => [{ id: 'e1', title: 'Registered Hackathon' } as Event],
    };
    clubs = { getMyClubs: jest.fn().mockResolvedValue([{ id: 'c1', name: 'Chess Club' } as Club]) };
    notifications.getNotifications.mockResolvedValue({
      data: [{ id: 'n1', title: 'Your ticket' } as Notification],
      total: 1,
      page: 1,
      limit: 100,
      totalPages: 1,
    });

    await TestBed.configureTestingModule({
      imports: [SettingsComponent],
      providers: [
        provideNoopAnimations(),
        { provide: AuthService, useValue: auth },
        { provide: NotificationService, useValue: notifications },
        { provide: EventService, useValue: events },
        { provide: ClubService, useValue: clubs },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsComponent);
    component = fixture.componentInstance;
    snackOpen = jest.spyOn(TestBed.inject(MatSnackBar), 'open').mockReturnValue(undefined as never);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => jest.restoreAllMocks());

  it('loads the notification preferences from the server', () => {
    expect(notifications.getPreferences).toHaveBeenCalled();
    expect(component.notificationForm.value['emailEventReminders']).toBe(false);
  });

  it('preferences persist to the server, not to localStorage', async () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem');
    component.notificationForm.patchValue({ emailAll: false, emailWaitlist: false });

    await component.saveNotifications();

    expect(notifications.updatePreferences).toHaveBeenCalledWith({
      emailAll: false,
      emailEventReminders: false,
      emailClubAnnouncements: true,
      emailWaitlist: false,
    });
    expect(setItem.mock.calls.some(([key]) => String(key).includes('notifications'))).toBe(false);
    expect(lastSnack()).toContain('saved');
  });

  it('does not report preferences as saved when the server refused them', async () => {
    notifications.updatePreferences.mockRejectedValue(apiError(500, 'INTERNAL', 'boom'));
    await component.saveNotifications();
    expect(lastSnack()).not.toMatch(/saved/i);
  });

  it('exportData writes the user real events, clubs and notifications', async () => {
    await component.exportData();

    const [content, filename] = (downloadFile as jest.Mock).mock.calls[0] as [string, string];
    const exported = JSON.parse(content) as Record<string, { title?: string; name?: string }[]>;
    expect(filename).toMatch(/^campusconnect-data-\d{4}-\d{2}-\d{2}\.json$/);
    expect(exported['events']![0]!.title).toBe('Registered Hackathon');
    expect(exported['clubs']![0]!.name).toBe('Chess Club');
    expect(exported['notifications']![0]!.title).toBe('Your ticket');
    expect(JSON.stringify(exported)).not.toContain('password');
  });

  it('exportData reads every page of notifications', async () => {
    notifications.getNotifications
      .mockResolvedValueOnce({ data: [{ id: 'n1', title: 'one' }], total: 2, page: 1, limit: 100, totalPages: 2 })
      .mockResolvedValueOnce({ data: [{ id: 'n2', title: 'two' }], total: 2, page: 2, limit: 100, totalPages: 2 });

    await component.exportData();

    const exported = JSON.parse((downloadFile as jest.Mock).mock.calls[0]![0] as string) as { notifications: unknown[] };
    expect(exported.notifications).toHaveLength(2);
  });

  it('exportData writes no file when a read fails', async () => {
    clubs.getMyClubs.mockRejectedValue(apiError(500, 'INTERNAL', 'boom'));
    await expect(component.exportData()).resolves.toBeUndefined();
    expect(downloadFile).not.toHaveBeenCalled();
    expect(lastSnack()).toBe('boom');
  });

  describe('changePassword', () => {
    beforeEach(() => {
      component.accountForm.patchValue({
        currentPassword: 'old-password',
        newPassword: 'new-password-1',
        confirmPassword: 'new-password-1',
      });
    });

    it('calls the api with both passwords', async () => {
      await component.saveAccount();
      expect(auth.changePassword).toHaveBeenCalledWith('old-password', 'new-password-1');
      expect(lastSnack()).toMatch(/password/i);
    });

    it('reports a wrong current password on the field and in the message', async () => {
      auth.changePassword.mockRejectedValue(apiError(400, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect'));

      await component.saveAccount();

      expect(lastSnack()).toContain('Current password is incorrect');
      expect(component.accountForm.get('currentPassword')?.hasError('wrongPassword')).toBe(true);
      // The form keeps what the user typed so they can correct it.
      expect(component.accountForm.get('newPassword')?.value).toBe('new-password-1');
    });
  });

  describe('account deletion', () => {
    it('shows the server explanation when the user is a sole president', async () => {
      jest.spyOn(window, 'confirm').mockReturnValue(true);
      auth.deleteAccount.mockRejectedValue(apiError(409, 'SOLE_PRESIDENT', 'You are the only president of: Chess Club.'));

      await expect(component.confirmDelete()).resolves.toBeUndefined();

      expect(lastSnack()).toContain('only president of: Chess Club');
    });

    it('does nothing when the user backs out', async () => {
      jest.spyOn(window, 'confirm').mockReturnValue(false);
      await component.confirmDelete();
      expect(auth.deleteAccount).not.toHaveBeenCalled();
    });
  });
});
