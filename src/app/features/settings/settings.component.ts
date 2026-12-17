import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule, MatSlideToggleChange } from '@angular/material/slide-toggle';
import { MatDividerModule } from '@angular/material/divider';
import { MatTabsModule } from '@angular/material/tabs';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../../core/services/auth.service';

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
            <h3>Email Notifications</h3>
            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-row">
                  <div class="setting-info">
                    <h4>All Notifications</h4>
                    <p>Receive email for every notification</p>
                  </div>
                  <mat-slide-toggle formControlName="emailAll" color="primary"></mat-slide-toggle>
                </div>
              </mat-card-content>
            </mat-card>

            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-row">
                  <div class="setting-info">
                    <h4>Event Reminders</h4>
                    <p>Get reminded 1 hour before events you registered for</p>
                  </div>
                  <mat-slide-toggle formControlName="emailEventReminders" color="primary"></mat-slide-toggle>
                </div>
              </mat-card-content>
            </mat-card>

            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-row">
                  <div class="setting-info">
                    <h4>Club Announcements</h4>
                    <p>Email when clubs you joined post announcements</p>
                  </div>
                  <mat-slide-toggle formControlName="emailClubAnnouncements" color="primary"></mat-slide-toggle>
                </div>
              </mat-card-content>
            </mat-card>

            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-row">
                  <div class="setting-info">
                    <h4>Waitlist Promotions</h4>
                    <p>Email when you move off a waitlist</p>
                  </div>
                  <mat-slide-toggle formControlName="emailWaitlist" color="primary"></mat-slide-toggle>
                </div>
              </mat-card-content>
            </mat-card>

            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-row">
                  <div class="setting-info">
                    <h4>Weekly Digest</h4>
                    <p>Summary of upcoming events every Monday</p>
                  </div>
                  <mat-slide-toggle formControlName="emailDigest" color="primary"></mat-slide-toggle>
                </div>
              </mat-card-content>
            </mat-card>

            <h3 style="margin-top: 24px;">Push Notifications</h3>
            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-row">
                  <div class="setting-info">
                    <h4>Enable Push</h4>
                    <p>Receive real-time notifications in browser</p>
                  </div>
                  <mat-slide-toggle formControlName="pushEnabled" color="primary" (change)="togglePush($event)"></mat-slide-toggle>
                </div>
              </mat-card-content>
            </mat-card>

            <div class="form-actions">
              <button mat-raised-button color="primary" (click)="saveNotifications()">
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
                  <mat-slide-toggle formControlName="compactMode" color="primary"></mat-slide-toggle>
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

      <mat-tab label="Privacy">
        <div class="tab-content">
          <form [formGroup]="privacyForm" class="settings-form">
            <h3>Profile Visibility</h3>
            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-row">
                  <div class="setting-info">
                    <h4>Show Profile to Public</h4>
                    <p>Allow others to view your profile and clubs</p>
                  </div>
                  <mat-slide-toggle formControlName="publicProfile" color="primary"></mat-slide-toggle>
                </div>
              </mat-card-content>
            </mat-card>

            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-row">
                  <div class="setting-info">
                    <h4>Show Event Registrations</h4>
                    <p>Display your registered events on your profile</p>
                  </div>
                  <mat-slide-toggle formControlName="showEvents" color="primary"></mat-slide-toggle>
                </div>
              </mat-card-content>
            </mat-card>

            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-row">
                  <div class="setting-info">
                    <h4>Show Club Memberships</h4>
                    <p>Display clubs you've joined on your profile</p>
                  </div>
                  <mat-slide-toggle formControlName="showClubs" color="primary"></mat-slide-toggle>
                </div>
              </mat-card-content>
            </mat-card>

            <h3 style="margin-top: 24px;">Data</h3>
            <mat-card appearance="outlined" class="setting-card">
              <mat-card-content>
                <div class="setting-actions">
                  <div>
                    <h4>Download Your Data</h4>
                    <p>Export all your account data as JSON</p>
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

            <div class="form-actions">
              <button mat-raised-button color="primary" (click)="savePrivacy()">
                Save Privacy Settings
              </button>
            </div>
          </form>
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

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>New Email</mat-label>
              <input matInput type="email" formControlName="newEmail">
              @if (accountForm.get('newEmail')?.hasError('email')) {
                <mat-error>Invalid email format</mat-error>
              }
            </mat-form-field>

            <mat-divider style="margin: 16px 0;"></mat-divider>

            <h3>Change Password</h3>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Current Password</mat-label>
              <input matInput type="password" formControlName="currentPassword">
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
              <button mat-raised-button color="primary" (click)="saveAccount()" [disabled]="accountForm.invalid">
                Save Account Changes
              </button>
            </div>
          </form>
        </div>
      </mat-tab>
    </mat-tab-group>
  </div>
  `,
  styles: [`
  .settings-page {
    max-width: 800px;
    margin: 0 auto;
  }

  .page-header {
    margin-bottom: 24px;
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

  .settings-tabs {
    background: white;
    border-radius: 12px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  }

  ::ng-deep .settings-tabs .mat-mdc-tab-header {
    background: #f9fafb;
    border-radius: 12px 12px 0 0;
  }

  ::ng-deep .settings-tabs .mat-mdc-tab {
    min-width: 140px;
    height: 48px;
    font-weight: 500;
  }

  .tab-content {
    padding: 24px;
  }

  .settings-form {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .settings-form h3 {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
    color: #1f2937;
  }

  .setting-card {
    margin-bottom: 8px;
  }

  .setting-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
  }

  .setting-actions {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
  }

  .setting-info {
    flex: 1;
    min-width: 0;
  }

  .setting-info h4 {
    margin: 0 0 4px;
    font-size: 0.9375rem;
    font-weight: 600;
    color: #1f2937;
  }

  .setting-info p {
    margin: 0;
    font-size: 0.8125rem;
    color: #6b7280;
  }

  .full-width {
    width: 100%;
  }

  .form-actions {
    display: flex;
    justify-content: flex-end;
    padding-top: 8px;
  }

  .form-actions button {
    min-width: 180px;
  }

  @media (max-width: 640px) {
    .tab-content {
      padding: 16px;
    }

    .setting-row {
      flex-direction: column;
      align-items: flex-start;
    }

    .setting-row mat-slide-toggle,
    .setting-row mat-form-field {
      width: 100%;
    }
  }
  `],
})
export class SettingsComponent {
  auth = inject(AuthService);
  fb = inject(FormBuilder);
  snackBar = inject(MatSnackBar);

  notificationForm: FormGroup;
  appearanceForm: FormGroup;
  privacyForm: FormGroup;
  accountForm: FormGroup;

  constructor() {
    this.notificationForm = this.fb.group({
      emailAll: [true],
      emailEventReminders: [true],
      emailClubAnnouncements: [true],
      emailWaitlist: [true],
      emailDigest: [false],
      pushEnabled: [false],
    });

    this.appearanceForm = this.fb.group({
      theme: ['system'],
      compactMode: [false],
    });

    this.privacyForm = this.fb.group({
      publicProfile: [true],
      showEvents: [true],
      showClubs: [true],
    });

    this.accountForm = this.fb.group({
      currentEmail: [this.auth.currentUser()?.email || ''],
      newEmail: ['', Validators.email],
      currentPassword: [''],
      newPassword: ['', Validators.minLength(8)],
      confirmPassword: [''],
    }, { validators: this.passwordMatchValidator });
    this.restore(this.notificationForm, 'notifications');
    this.restore(this.appearanceForm, 'appearance');
    this.applyAppearance(this.appearanceForm.value);
    this.restore(this.privacyForm, 'privacy');
  }

  passwordMatchValidator(form: FormGroup) {
    const newPass = form.get('newPassword')?.value;
    const confirmPass = form.get('confirmPassword')?.value;
    return newPass && confirmPass && newPass !== confirmPass ? { passwordMismatch: true } : null;
  }

  async saveNotifications(): Promise<void> {
    this.persist('notifications', this.notificationForm.value);
    this.snackBar.open('Notification settings saved', 'OK', { duration: 3000 });
  }

  async saveAppearance(): Promise<void> {
    this.persist('appearance', this.appearanceForm.value);
    this.applyAppearance(this.appearanceForm.value);
    this.snackBar.open('Appearance settings saved', 'OK', { duration: 3000 });
  }

  async savePrivacy(): Promise<void> {
    this.persist('privacy', this.privacyForm.value);
    this.snackBar.open('Privacy settings saved', 'OK', { duration: 3000 });
  }

  async saveAccount(): Promise<void> {
    if (this.accountForm.invalid) return;
    const { newEmail, currentPassword, newPassword } = this.accountForm.value;
    if (!newEmail && !newPassword) return;
    if (!currentPassword) {
      this.accountForm.get('currentPassword')?.setErrors({ required: true });
      this.accountForm.get('currentPassword')?.markAsTouched();
      return;
    }
    if (newEmail) {
      this.snackBar.open('Email address cannot be changed.', 'OK', { duration: 3000 });
      return;
    }
    try {
      if (newPassword) await this.auth.changePassword(currentPassword, newPassword);
      this.accountForm.reset({
        currentEmail: this.auth.currentUser()?.email || '',
        newEmail: '',
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      this.snackBar.open('Account updated', 'OK', { duration: 3000 });
    } catch {
      this.snackBar.open('Could not update account', 'OK', { duration: 3000 });
    }
  }

  private storageKey(section: string): string {
    return `cc_settings_${this.auth.currentUser()?.id ?? 'anon'}_${section}`;
  }

  private persist(section: string, value: unknown): void {
    try {
      localStorage.setItem(this.storageKey(section), JSON.stringify(value));
    } catch {
      this.snackBar.open('Could not save settings', 'OK', { duration: 3000 });
    }
  }

  private restore(form: FormGroup, section: string): void {
    try {
      const raw = localStorage.getItem(this.storageKey(section));
      if (raw) form.patchValue(JSON.parse(raw));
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

  togglePush(event: MatSlideToggleChange): void {
    if (event.checked) {
      // Request notification permission
      if ('Notification' in window) {
        Notification.requestPermission();
      }
    }
  }

  exportData(): void {
    const data = {
      user: this.auth.currentUser(),
      events: [],
      clubs: [],
      notifications: [],
      settings: {
        notifications: this.notificationForm.value,
        appearance: this.appearanceForm.value,
        privacy: this.privacyForm.value,
      },
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campusconnect-data-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  confirmDelete(): void {
    if (confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      this.auth.deleteAccount();
    }
  }
}