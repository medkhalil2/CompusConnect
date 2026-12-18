import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatDividerModule } from '@angular/material/divider';
import { MatTabsModule } from '@angular/material/tabs';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../../core/services/auth.service';
import { EventService } from '../../core/services/event.service';
import { ClubService } from '../../core/services/club.service';
import { NotificationService } from '../../core/services/notification.service';
import { downloadFile } from '../../core/services/download';
import { apiErrorCode, apiErrorMessage } from '../../core/api/error-message';
import { Notification } from '../../core/models';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatDividerModule,
    MatTabsModule,
  ],
  template: `
  <div class="settings-page">
    <header class="page-header">
      <h1>Settings</h1>
      <p class="subtitle">Customize your CampusConnect experience</p>
    </header>

    <mat-tab-group class="settings-tabs" animationDuration="200ms">
      <mat-tab label="Notifications">
        <div class="tab-content">
          <form [formGroup]="notificationForm" class="settings-form">
            <h3>Notification Preferences</h3>
            <p class="setting-note">
              Registration receipts, event changes and cancellations, club membership decisions, announcements and
              emergency notices are always delivered. These switches control the three kinds below.
            </p>
            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-row">
                  <div class="setting-info">
                    <h4>All Notifications</h4>
                    <p>Master switch for event reminders, club announcements and waitlist promotions</p>
                  </div>
                  <mat-slide-toggle formControlName="emailAll" color="primary" aria-label="All notifications"></mat-slide-toggle>
                </div>
              </mat-card-content>
            </mat-card>

            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-row">
                  <div class="setting-info">
                    <h4>Event Reminders</h4>
                    <p>Get reminded before events you registered for</p>
                  </div>
                  <mat-slide-toggle formControlName="emailEventReminders" color="primary" aria-label="Event reminders"></mat-slide-toggle>
                </div>
              </mat-card-content>
            </mat-card>

            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-row">
                  <div class="setting-info">
                    <h4>Club Announcements</h4>
                    <p>Notify me when clubs I joined post announcements</p>
                  </div>
                  <mat-slide-toggle formControlName="emailClubAnnouncements" color="primary" aria-label="Club announcements"></mat-slide-toggle>
                </div>
              </mat-card-content>
            </mat-card>

            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-row">
                  <div class="setting-info">
                    <h4>Waitlist Promotions</h4>
                    <p>Notify me when I move off a waitlist</p>
                  </div>
                  <mat-slide-toggle formControlName="emailWaitlist" color="primary" aria-label="Waitlist promotions"></mat-slide-toggle>
                </div>
              </mat-card-content>
            </mat-card>

            <div class="form-actions">
              <button mat-raised-button color="primary" type="button" (click)="saveNotifications()" [disabled]="savingNotifications">
                Save Notification Settings
              </button>
            </div>
          </form>
        </div>
      </mat-tab>

      <mat-tab label="Appearance">
        <div class="tab-content">
          <form [formGroup]="appearanceForm" class="settings-form">
            <h3>Theme</h3>
            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-row">
                  <div class="setting-info">
                    <h4>Theme Mode</h4>
                    <p>Choose your preferred color scheme</p>
                  </div>
                  <mat-form-field appearance="outline">
                    <mat-select formControlName="theme">
                      <mat-option value="light">Light</mat-option>
                      <mat-option value="dark">Dark</mat-option>
                      <mat-option value="system">System Default</mat-option>
                    </mat-select>
                  </mat-form-field>
                </div>
              </mat-card-content>
            </mat-card>

            <h3 style="margin-top: 24px;">Density</h3>
            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-row">
                  <div class="setting-info">
                    <h4>Compact Mode</h4>
                    <p>Reduce spacing for more content on screen</p>
                  </div>
                  <mat-slide-toggle formControlName="compactMode" color="primary" aria-label="Compact mode"></mat-slide-toggle>
                </div>
              </mat-card-content>
            </mat-card>

            <div class="form-actions">
              <button mat-raised-button color="primary" (click)="saveAppearance()">
                Save Appearance Settings
              </button>
            </div>
          </form>
        </div>
      </mat-tab>

      <mat-tab label="Data">
        <div class="tab-content">
          <div class="settings-form">
            <h3>Your Data</h3>
            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-actions">
                  <div>
                    <h4>Download Your Data</h4>
                    <p>Download your profile, registrations, clubs and notifications as JSON</p>
                  </div>
                  <button mat-stroked-button (click)="exportData()">
                    <mat-icon>download</mat-icon>
                    Export Data
                  </button>
                </div>
              </mat-card-content>
            </mat-card>

            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-actions">
                  <div>
                    <h4>Delete Account</h4>
                    <p>Permanently delete your account and all data</p>
                  </div>
                  <button mat-stroked-button color="warn" (click)="confirmDelete()">
                    <mat-icon>delete_forever</mat-icon>
                    Delete Account
                  </button>
                </div>
              </mat-card-content>
            </mat-card>

          </div>
        </div>
      </mat-tab>

      <mat-tab label="Account">
        <div class="tab-content">
          <form [formGroup]="accountForm" class="settings-form">
            <h3>Email & Password</h3>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Current Email</mat-label>
              <input matInput type="email" formControlName="currentEmail" readonly>
            </mat-form-field>

            <mat-divider style="margin: 16px 0;"></mat-divider>

            <h3>Change Password</h3>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Current Password</mat-label>
              <input matInput type="password" formControlName="currentPassword">
              @if (accountForm.get('currentPassword')?.hasError('wrongPassword')) {
                <mat-error>Current password is incorrect</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>New Password</mat-label>
              <input matInput type="password" formControlName="newPassword">
              @if (accountForm.get('newPassword')?.hasError('minlength')) {
                <mat-error>Password must be at least 8 characters</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Confirm New Password</mat-label>
              <input matInput type="password" formControlName="confirmPassword">
              @if (accountForm.hasError('passwordMismatch')) {
                <mat-error>Passwords do not match</mat-error>
              }
            </mat-form-field>

            <div class="form-actions">
              <button mat-raised-button color="primary" type="button" (click)="saveAccount()" [disabled]="accountForm.invalid">
                Change Password
              </button>
            </div>
          </form>
        </div>
      </mat-tab>
    </mat-tab-group>
  </div>
  `,
  styles: [`
  :host { display: block; }
  .settings-page { max-width: 1280px; margin: 0 auto; padding: 32px 0 64px; color: var(--ink); }

  .page-header { margin-bottom: 24px; }
  .page-header h1 {
    margin: 0 0 12px; font-family: var(--font-display); font-weight: 800; text-transform: uppercase;
    line-height: 0.86; font-size: clamp(48px, 7vw, 88px); color: var(--ink);
  }
  .subtitle { margin: 0; color: var(--mute); font-size: 15px; }

  .settings-tabs {
    --mat-tab-header-active-label-text-color: var(--ink);
    --mat-tab-header-active-focus-label-text-color: var(--ink);
    --mat-tab-header-active-hover-label-text-color: var(--ink);
    --mat-tab-header-inactive-label-text-color: var(--mute);
    --mat-tab-header-inactive-focus-label-text-color: var(--ink);
    --mat-tab-header-inactive-hover-label-text-color: var(--ink);
    --mat-tab-header-divider-color: var(--line);
    --mat-tab-header-active-ripple-color: var(--hot);
    --mat-tab-header-inactive-ripple-color: var(--hot);
    --mdc-tab-indicator-active-indicator-color: var(--hot);
    --mat-tab-header-label-text-font: 'Figtree', sans-serif;
    --mat-tab-header-label-text-size: 15px;
    --mat-tab-header-label-text-weight: 600;
    background: var(--bg-card);
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: none;
    overflow: hidden;
  }
  ::ng-deep .settings-tabs .mat-mdc-tab-header { background: transparent; padding: 0 4px; }
  ::ng-deep .settings-tabs .mat-mdc-tab { min-width: 0; height: 48px; padding: 0 20px; }
  ::ng-deep .settings-tabs .mat-mdc-tab-body-wrapper { background: transparent; }

  .tab-content { padding: 24px; }

  .settings-form { display: flex; flex-direction: column; gap: 16px; max-width: 640px; }
  .settings-form h3 { margin: 0; font-size: 18px; font-weight: 600; color: var(--ink); }
  .setting-note { margin: 0 0 12px; color: var(--mute); font-size: 14px; }

  .setting-card {
    --mdc-outlined-card-container-color: transparent;
    --mdc-outlined-card-outline-color: var(--line);
    --mdc-outlined-card-container-shape: 12px;
    --mat-card-subtitle-text-color: var(--mute);
    background: rgba(246, 238, 236, 0.03);
    color: var(--ink);
    border-radius: 12px;
    box-shadow: none;
    margin-bottom: 8px;
  }

  .setting-row, .setting-actions { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
  .setting-info { flex: 1; min-width: 0; }
  .setting-info h4, .setting-actions h4 { margin: 0 0 4px; font-size: 16px; font-weight: 600; color: var(--ink); }
  .setting-info p, .setting-actions p { margin: 0; font-size: 14px; color: var(--mute); }

  .setting-card ::ng-deep .mat-mdc-card-content { padding: 16px; }
  .setting-card ::ng-deep .mat-mdc-form-field-subscript-wrapper { display: none; }
  .setting-card {
    --mat-slide-toggle-selected-track-color: var(--burgundy);
    --mat-slide-toggle-selected-handle-color: #fff;
    --mat-slide-toggle-selected-hover-track-color: var(--burgundy);
    --mat-slide-toggle-selected-focus-track-color: var(--burgundy);
    --mat-slide-toggle-selected-pressed-track-color: var(--burgundy);
    --mat-slide-toggle-selected-hover-handle-color: #fff;
    --mat-slide-toggle-selected-focus-handle-color: #fff;
    --mat-slide-toggle-selected-pressed-handle-color: #fff;
    --mat-slide-toggle-unselected-track-color: rgba(246, 238, 236, 0.18);
    --mat-slide-toggle-unselected-hover-track-color: rgba(246, 238, 236, 0.18);
    --mat-slide-toggle-unselected-focus-track-color: rgba(246, 238, 236, 0.18);
    --mat-slide-toggle-unselected-pressed-track-color: rgba(246, 238, 236, 0.18);
    --mat-slide-toggle-unselected-handle-color: #d9cfcd;
    --mat-slide-toggle-unselected-hover-handle-color: #fff;
    --mat-slide-toggle-unselected-focus-handle-color: #fff;
    --mat-slide-toggle-unselected-pressed-handle-color: #fff;
    --mat-slide-toggle-unselected-track-outline-color: #8f8281;
  }

  .full-width { width: 100%; }
  .form-actions { display: flex; justify-content: flex-end; padding-top: 8px; }
  .form-actions button { min-width: 180px; min-height: 40px; }
  .setting-actions button { white-space: nowrap; flex-shrink: 0; }

  .settings-form ::ng-deep .mat-mdc-raised-button.mat-primary:not(:disabled) {
    --mdc-protected-button-container-color: var(--burgundy);
    --mdc-protected-button-label-text-color: #fff;
    --mat-protected-button-container-color: var(--burgundy);
    --mat-protected-button-label-text-color: #fff;
    background-color: var(--burgundy); color: #fff; box-shadow: none;
  }
  .settings-form ::ng-deep .mat-mdc-raised-button.mat-primary:disabled { opacity: 0.55; }
  .settings-form ::ng-deep .mat-mdc-outlined-button {
    --mdc-outlined-button-label-text-color: var(--ink);
    --mdc-outlined-button-outline-color: var(--hot);
    --mat-outlined-button-label-text-color: var(--ink);
    --mat-outlined-button-outline-color: var(--hot);
    border-width: 1.5px; min-height: 40px;
  }
  .settings-form ::ng-deep .mat-mdc-outlined-button.mat-warn {
    --mdc-outlined-button-label-text-color: #ff8a8a;
    --mdc-outlined-button-outline-color: #ff8a8a;
    --mat-outlined-button-label-text-color: #ff8a8a;
    --mat-outlined-button-outline-color: #ff8a8a;
  }
  ::ng-deep .settings-form .mat-divider { border-top-color: var(--line); }

  @media (max-width: 640px) {
    .settings-page { padding: 24px 16px 48px; }
    .tab-content { padding: 16px; }
    .setting-row, .setting-actions { flex-direction: column; align-items: flex-start; }
    .setting-row mat-form-field { width: 100%; }
    .form-actions button { width: 100%; }
  }
  `],
})
export class SettingsComponent implements OnInit {
  auth = inject(AuthService);
  fb = inject(FormBuilder);
  snackBar = inject(MatSnackBar);
  private readonly notificationService = inject(NotificationService);
  private readonly eventService = inject(EventService);
  private readonly clubService = inject(ClubService);

  notificationForm: FormGroup;
  appearanceForm: FormGroup;
  accountForm: FormGroup;
  savingNotifications = false;

  constructor() {
    // Mirrors the server's preference gates; the values are loaded from the server in `ngOnInit`.
    this.notificationForm = this.fb.group({
      emailAll: [true],
      emailEventReminders: [true],
      emailClubAnnouncements: [true],
      emailWaitlist: [true],
    });

    // Appearance is a property of this browser, not of the account, so it stays in local storage.
    this.appearanceForm = this.fb.group({
      theme: ['system'],
      compactMode: [false],
    });

    this.accountForm = this.fb.group({
      currentEmail: [this.auth.currentUser()?.email || ''],
      currentPassword: [''],
      newPassword: ['', Validators.minLength(8)],
      confirmPassword: [''],
    }, { validators: this.passwordMatchValidator });
    this.restoreAppearance();
    this.applyAppearance(this.appearanceForm.value);
  }

  ngOnInit(): void {
    void this.loadPreferences();
  }

  passwordMatchValidator(form: FormGroup) {
    const newPass = form.get('newPassword')?.value;
    const confirmPass = form.get('confirmPassword')?.value;
    return newPass && confirmPass && newPass !== confirmPass ? { passwordMismatch: true } : null;
  }

  private async loadPreferences(): Promise<void> {
    try {
      this.notificationForm.patchValue(await this.notificationService.getPreferences());
    } catch (err) {
      this.snackBar.open(apiErrorMessage(err, 'Could not load your notification settings'), 'OK', { duration: 5000 });
    }
  }

  async saveNotifications(): Promise<void> {
    this.savingNotifications = true;
    try {
      const saved = await this.notificationService.updatePreferences(this.notificationForm.getRawValue());
      this.notificationForm.patchValue(saved);
      this.snackBar.open('Notification settings saved', 'OK', { duration: 3000 });
    } catch (err) {
      this.snackBar.open(apiErrorMessage(err, 'Could not save notification settings'), 'OK', { duration: 5000 });
    } finally {
      this.savingNotifications = false;
    }
  }

  async saveAppearance(): Promise<void> {
    try {
      localStorage.setItem(this.appearanceKey(), JSON.stringify(this.appearanceForm.value));
    } catch {
      this.snackBar.open('Could not save settings', 'OK', { duration: 3000 });
      return;
    }
    this.applyAppearance(this.appearanceForm.value);
    this.snackBar.open('Appearance settings saved', 'OK', { duration: 3000 });
  }

  /** Changing the password signs every session out, this one included; the auth service routes to sign-in. */
  async saveAccount(): Promise<void> {
    if (this.accountForm.invalid) return;
    const { currentPassword, newPassword } = this.accountForm.getRawValue();
    if (!newPassword) return;
    if (!currentPassword) {
      this.accountForm.get('currentPassword')?.setErrors({ required: true });
      this.accountForm.get('currentPassword')?.markAsTouched();
      return;
    }
    try {
      await this.auth.changePassword(currentPassword, newPassword);
    } catch (err) {
      if (apiErrorCode(err) === 'INVALID_CURRENT_PASSWORD') {
        this.accountForm.get('currentPassword')?.setErrors({ wrongPassword: true });
        this.accountForm.get('currentPassword')?.markAsTouched();
      }
      this.snackBar.open(apiErrorMessage(err, 'Could not change your password'), 'OK', { duration: 5000 });
      return;
    }
    this.accountForm.reset({ currentEmail: this.auth.currentUser()?.email || '' });
    this.snackBar.open('Password changed. Sign in again with your new password.', 'OK', { duration: 5000 });
  }

  private appearanceKey(): string {
    return `cc_settings_${this.auth.currentUser()?.id ?? 'anon'}_appearance`;
  }

  private restoreAppearance(): void {
    try {
      const raw = localStorage.getItem(this.appearanceKey());
      if (raw) this.appearanceForm.patchValue(JSON.parse(raw));
    } catch {
      /* ignore corrupt stored settings */
    }
  }

  private applyAppearance(v: { theme: string; compactMode: boolean }): void {
    const root = document.documentElement;
    const dark = v.theme === 'dark' ||
      (v.theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    root.classList.toggle('compact', !!v.compactMode);
  }

  /** Every page of the user's notifications, not only the one the Notifications screen last loaded. */
  private async allNotifications(): Promise<Notification[]> {
    const all: Notification[] = [];
    for (let page = 1, pages = 1; page <= pages; page++) {
      const res = await this.notificationService.getNotifications(page, 100);
      all.push(...res.data);
      pages = res.totalPages;
    }
    return all;
  }

  async exportData(): Promise<void> {
    try {
      const registrations = await this.eventService.loadMyRegistrations();
      const clubs = await this.clubService.getMyClubs();
      const notifications = await this.allNotifications();
      const data = {
        user: this.auth.currentUser(),
        events: this.eventService.myRegistrations(),
        registrations,
        clubs,
        notifications,
        settings: {
          notifications: this.notificationForm.getRawValue(),
          appearance: this.appearanceForm.value,
        },
        exportedAt: new Date().toISOString(),
      };
      downloadFile(JSON.stringify(data, null, 2), `campusconnect-data-${data.exportedAt.split('T')[0]}.json`, 'application/json');
    } catch (err) {
      this.snackBar.open(apiErrorMessage(err, 'Could not export your data'), 'OK', { duration: 5000 });
    }
  }

  async confirmDelete(): Promise<void> {
    if (!confirm('Are you sure you want to delete your account? This action cannot be undone.')) return;
    try {
      await this.auth.deleteAccount();
    } catch (err) {
      // 409 SOLE_PRESIDENT names the clubs that still need a president.
      this.snackBar.open(apiErrorMessage(err, 'Could not delete your account'), 'OK', { duration: 8000 });
    }
  }
}
