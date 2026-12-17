import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { MatChipsModule } from '@angular/material/chips';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../core/services/auth.service';
import { EventService } from '../../core/services/event.service';
import { ClubService } from '../../core/services/club.service';
import { NotificationService } from '../../core/services/notification.service';
import { Event as EventModel } from '../../core/models';
@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatTabsModule,
    MatChipsModule,
    MatDividerModule,
    MatProgressSpinnerModule,
  ],
  template: `
  <div class="profile-page">
    <header class="page-header">
      <h1>Profile</h1>
      <p class="subtitle">Manage your account and view your activity</p>
    </header>

    <mat-tab-group class="profile-tabs" animationDuration="200ms">
      <mat-tab label="Overview">
        <div class="tab-content">
          <div class="profile-header">
            <div class="avatar-section">
              <div class="avatar" [style.background-image]="'url(' + (auth.currentUser()?.avatarUrl || '') + ')'">
                @if (!auth.currentUser()?.avatarUrl) { <mat-icon>person</mat-icon> }
              </div>
              <div class="avatar-actions">
                <button mat-stroked-button (click)="triggerFileInput()">
                  <mat-icon>camera_alt</mat-icon>
                  Change Photo
                </button>
                <input #fileInput type="file" accept="image/*" (change)="onAvatarChange($event)" hidden>
              </div>
            </div>
            <div class="profile-info">
              <h2>{{ auth.currentUser()?.firstName }} {{ auth.currentUser()?.lastName }}</h2>
              <p class="email">{{ auth.currentUser()?.email }}</p>
              <div class="role-badge" [style.background-color]="getRoleColor()">
                {{ getRoleLabel() }}
              </div>
              <p class="member-since">Member since {{ formatDate(auth.currentUser()?.createdAt) }}</p>
            </div>
          </div>

          <mat-divider></mat-divider>

          <div class="stats-grid">
            <mat-card class="stat-card" appearance="outlined">
              <mat-card-content>
                <div class="stat-icon events"><mat-icon>event</mat-icon></div>
                <div class="stat-value">{{ myEvents().length }}</div>
                <div class="stat-label">Registered Events</div>
              </mat-card-content>
            </mat-card>
            <mat-card class="stat-card" appearance="outlined">
              <mat-card-content>
                <div class="stat-icon clubs"><mat-icon>groups</mat-icon></div>
                <div class="stat-value">{{ myClubs().length }}</div>
                <div class="stat-label">Joined Clubs</div>
              </mat-card-content>
            </mat-card>
            <mat-card class="stat-card" appearance="outlined">
              <mat-card-content>
                <div class="stat-icon notifications"><mat-icon>notifications</mat-icon></div>
                <div class="stat-value">{{ notificationService.unreadCount() }}</div>
                <div class="stat-label">Unread Notifications</div>
              </mat-card-content>
            </mat-card>
          </div>
        </div>
      </mat-tab>

      <mat-tab label="My Events">
        <div class="tab-content">
          @if (myEvents().length > 0) {
            <div class="events-list">
              @for (event of myEvents(); track event.id) {
                <a routerLink="/events/{{ event.id }}" class="event-item">
                  <div class="event-date" [style.background-color]="EventService.getCategoryColor(event.category)">
                    <span class="day">{{ getDay(event.startDate) }}</span>
                    <span class="month">{{ getMonth(event.startDate) }}</span>
                  </div>
                  <div class="event-details">
                    <h3>{{ event.title }}</h3>
                    <p class="event-meta">
                      <mat-icon>schedule</mat-icon>{{ formatEventTime(event.startDate, event.endDate) }}
                      <span class="separator">•</span>
                      <mat-icon>location_on</mat-icon>{{ event.location }}
                    </p>
                    <div class="event-tags">
                      @for (tag of event.tags.slice(0, 3); track tag) { <mat-chip>{{ tag }}</mat-chip> }
                    </div>
                  </div>
                  <button mat-icon-button (click)="$event.stopPropagation(); cancelRegistration(event)" matTooltip="Cancel registration">
                    <mat-icon>cancel</mat-icon>
                  </button>
                </a>
              }
            </div>
          } @else {
            <div class="empty-state">
              <mat-icon>event_available</mat-icon>
              <h3>No registered events</h3>
              <p>Browse events and register to see them here</p>
              <a mat-raised-button color="primary" routerLink="/events">Explore Events</a>
            </div>
          }
        </div>
      </mat-tab>
      <mat-tab label="My Clubs">
        <div class="tab-content">
          @if (myClubs().length > 0) {
            <div class="clubs-list">
              @for (club of myClubs(); track club.id) {
                <a routerLink="/clubs/{{ club.id }}" class="club-item">
                  <div class="club-logo" [style.background-image]="'url(' + (club.logoUrl || '') + ')'">
                    @if (!club.logoUrl) { <mat-icon>groups</mat-icon> }
                  </div>
                  <div class="club-info">
                    <h3>{{ club.name }}</h3>
                    <p class="club-meta">{{ club.memberCount }} members · {{ getRole(club.id) }}</p>
                  </div>
                  <mat-icon>chevron_right</mat-icon>
                </a>
              }
            </div>
          } @else {
            <div class="empty-state">
              <mat-icon>groups</mat-icon>
              <h3>No clubs joined</h3>
              <p>Join clubs to connect with communities</p>
              <a mat-raised-button color="primary" routerLink="/clubs">Explore Clubs</a>
            </div>
          }
        </div>
      </mat-tab>

      <mat-tab label="Settings">
        <div class="tab-content">
          <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="settings-form">
            <h3>Personal Information</h3>
            <div class="form-row">
              <mat-form-field appearance="outline" class="full-width">
                <mat-label>First Name</mat-label>
                <input matInput formControlName="firstName" required>
                @if (profileForm.get('firstName')?.hasError('required')) {
                  <mat-error>First name is required</mat-error>
                }
              </mat-form-field>
              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Last Name</mat-label>
                <input matInput formControlName="lastName" required>
                @if (profileForm.get('lastName')?.hasError('required')) {
                  <mat-error>Last name is required</mat-error>
                }
              </mat-form-field>
            </div>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Email</mat-label>
              <input matInput type="email" formControlName="email" required>
              @if (profileForm.get('email')?.hasError('required')) {
                <mat-error>Email is required</mat-error>
              }
              @if (profileForm.get('email')?.hasError('email')) {
                <mat-error>Invalid email format</mat-error>
              }
            </mat-form-field>
            
            <h3 style="margin-top: 24px;">Notifications</h3>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Email Notifications</mat-label>
              <mat-select formControlName="emailNotifications">
                <mat-option value="all">All notifications</mat-option>
                <mat-option value="important">Important only</mat-option>
                <mat-option value="none">None</mat-option>
              </mat-select>
            </mat-form-field>

            <div class="form-actions">
              <button mat-button type="button" (click)="resetForm()">Cancel</button>
              <button mat-raised-button color="primary" type="submit" [disabled]="profileForm.invalid || saving()">
                <mat-spinner diameter="20" *ngIf="saving()"></mat-spinner>
                <span *ngIf="!saving()">Save Changes</span>
              </button>
            </div>
          </form>

          <mat-divider style="margin: 24px 0;"></mat-divider>

          <div class="danger-zone">
            <h3>Danger Zone</h3>
            <p>Irreversible actions</p>
            <button mat-stroked-button color="warn" (click)="deleteAccount()">
              <mat-icon>delete_forever</mat-icon>
              Delete Account
            </button>
          </div>
        </div>
      </mat-tab>
    </mat-tab-group>
  </div>
  `,
  styles: [`
  .profile-page {
    max-width: 900px;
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

  .profile-tabs {
    background: white;
    border-radius: 12px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  }

  ::ng-deep .profile-tabs .mat-mdc-tab-header {
    background: #f9fafb;
    border-radius: 12px 12px 0 0;
  }

  ::ng-deep .profile-tabs .mat-mdc-tab {
    min-width: 140px;
    height: 48px;
    font-weight: 500;
  }

  .tab-content {
    padding: 24px;
  }

  /* Profile Header */
  .profile-header {
    display: flex;
    gap: 24px;
    padding-bottom: 24px;
    margin-bottom: 24px;
    border-bottom: 1px solid #e5e7eb;
    flex-wrap: wrap;
  }

  .avatar-section {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }

  .avatar {
    width: 120px;
    height: 120px;
    border-radius: 50%;
    background-size: cover;
    background-position: center;
    background-color: #f3f4f6;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #9ca3af;
    box-shadow: 0 4px 16px rgba(0,0,0,0.1);
  }

  .avatar mat-icon {
    font-size: 48px;
    width: 48px;
    height: 48px;
  }

  .avatar-actions button {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .profile-info {
    flex: 1;
    min-width: 200px;
  }

  .profile-info h2 {
    margin: 0 0 4px;
    font-size: 1.75rem;
    font-weight: 600;
    color: #1f2937;
  }

  .email {
    margin: 0 0 12px;
    font-size: 1rem;
    color: #6b7280;
  }

  .role-badge {
    display: inline-block;
    padding: 4px 12px;
    border-radius: 16px;
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: white;
    margin-bottom: 8px;
  }

  .member-since {
    margin: 0;
    font-size: 0.875rem;
    color: #9ca3af;
  }

  /* Stats Grid */
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 16px;
  }

  .stat-card {
    text-align: center;
    padding: 24px 16px;
  }

  .stat-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 48px;
    border-radius: 12px;
    margin-bottom: 12px;
  }

  .stat-icon mat-icon {
    font-size: 24px;
    width: 24px;
    height: 24px;
    color: white;
  }

  .stat-icon.events { background: #3b82f6; }
  .stat-icon.clubs { background: #8b5cf6; }
  .stat-icon.notifications { background: #f97316; }

  .stat-value {
    font-size: 2rem;
    font-weight: 700;
    color: #1f2937;
    line-height: 1;
    margin-bottom: 4px;
  }

  .stat-label {
    font-size: 0.875rem;
    color: #6b7280;
    font-weight: 500;
  }

  /* Lists */
  .events-list, .clubs-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .event-item {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 16px;
    border-radius: 12px;
    background: white;
    box-shadow: 0 1px 4px rgba(0,0,0,0.04);
    border: 1px solid #f3f4f6;
    text-decoration: none;
    color: inherit;
    transition: all 0.2s;
  }

  .event-item:hover {
    box-shadow: 0 4px 12px rgba(0,0,0,0.08);
    border-color: #e5e7eb;
  }

  .event-date {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 8px 12px;
    border-radius: 10px;
    color: white;
    min-width: 56px;
  }

  .event-date .day {
    font-size: 1.5rem;
    font-weight: 700;
    line-height: 1;
  }

  .event-date .month {
    font-size: 0.6875rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    opacity: 0.9;
  }

  .event-details {
    flex: 1;
    min-width: 0;
  }

  .event-details h3 {
    margin: 0 0 8px;
    font-size: 1rem;
    font-weight: 600;
    color: #1f2937;
  }

  .event-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    font-size: 0.8125rem;
    color: #6b7280;
    margin-bottom: 8px;
  }

  .event-meta mat-icon {
    font-size: 18px;
    width: 18px;
    height: 18px;
    margin-right: 6px;
    vertical-align: middle;
  }

  .separator { color: #d1d5db; }

  .event-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .event-tags mat-chip {
    font-size: 0.6875rem;
    height: 24px;
  }

  .club-item {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 16px;
    border-radius: 12px;
    background: white;
    box-shadow: 0 1px 4px rgba(0,0,0,0.04);
    border: 1px solid #f3f4f6;
    text-decoration: none;
    color: inherit;
    transition: all 0.2s;
  }

  .club-item:hover {
    box-shadow: 0 4px 12px rgba(0,0,0,0.08);
    border-color: #e5e7eb;
  }

  .club-logo {
    width: 56px;
    height: 56px;
    border-radius: 12px;
    background-size: cover;
    background-position: center;
    background-color: #f3f4f6;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #9ca3af;
    flex-shrink: 0;
  }

  .club-logo mat-icon {
    font-size: 28px;
    width: 28px;
    height: 28px;
  }

  .club-info {
    flex: 1;
    min-width: 0;
  }

  .club-info h3 {
    margin: 0 0 4px;
    font-size: 1rem;
    font-weight: 600;
    color: #1f2937;
  }

  .club-meta {
    margin: 0;
    font-size: 0.8125rem;
    color: #6b7280;
  }

  /* Settings Form */
  .settings-form {
    display: flex;
    flex-direction: column;
    gap: 20px;
    max-width: 600px;
  }

  .settings-form h3 {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
    color: #1f2937;
  }

  .form-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }

  .full-width {
    width: 100%;
  }

  .form-actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    padding-top: 8px;
  }

  .form-actions button[mat-raised-button] {
    min-width: 140px;
  }

  .form-actions mat-spinner {
    margin-right: 8px;
  }

  /* Danger Zone */
  .danger-zone {
    padding: 24px;
    background: #fef2f1;
    border-radius: 12px;
    border: 1px solid #fecaca;
  }

  .danger-zone h3 {
    margin: 0 0 8px;
    font-size: 1.125rem;
    font-weight: 600;
    color: #991b1b;
  }

  .danger-zone p {
    margin: 0 0 16px;
    font-size: 0.875rem;
    color: #991b1b;
  }

  .danger-zone button {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  /* Empty States */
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
    margin: 0 0 24px;
    font-size: 0.875rem;
  }

  @media (max-width: 768px) {
    .tab-content {
      padding: 16px;
    }

    .profile-header {
      flex-direction: column;
      align-items: center;
      text-align: center;
    }

    .form-row {
      grid-template-columns: 1fr;
    }
  }
  `],
})
export class ProfileComponent {
  auth = inject(AuthService);
  eventService = inject(EventService);
  clubService = inject(ClubService);
  notificationService = inject(NotificationService);
  fb = inject(FormBuilder);

  snackBar = inject(MatSnackBar);
  profileForm: FormGroup;
  saving = signal(false);
  myEvents = computed(() => this.eventService.myRegistrations());
  myClubs = computed(() => this.clubService.myMemberships());
  constructor() {
    // Registrations and memberships are server data; nothing is cached until they are asked for.
    this.eventService.loadMyRegistrations().catch(() => this.snackBar.open('Could not load your events', 'OK', { duration: 3000 }));
    this.clubService.getMyClubs().catch(() => this.snackBar.open('Could not load your clubs', 'OK', { duration: 3000 }));
    const user = this.auth.currentUser();
    let emailNotifications = 'all';
    try {
      emailNotifications =
        localStorage.getItem(`cc_settings_${user?.id}_emailNotifications`) || 'all';
    } catch { /* storage unavailable */ }
    this.profileForm = this.fb.group({
      firstName: [user?.firstName || '', Validators.required],
      lastName: [user?.lastName || '', Validators.required],
      email: [user?.email || '', [Validators.required, Validators.email]],
      emailNotifications: [emailNotifications],
    });
  }

  getRoleLabel(): string {
    const role = this.auth.currentUser()?.role;
    const labels: Record<string, string> = {
      student: 'Student',
      club_admin: 'Club Admin',
      faculty: 'Faculty',
      admin: 'Administrator',
    };
    return labels[role || ''] || role || '';
  }

  getRoleColor(): string {
    const role = this.auth.currentUser()?.role;
    const colors: Record<string, string> = {
      student: '#3b82f6',
      club_admin: '#8b5cf6',
      faculty: '#22c55e',
      admin: '#ef4444',
    };
    return colors[role || ''] || '#6b7280';
  }

  getRole(clubId: string): string {
    return this.auth.clubRoles()[clubId] || 'Member';
  }

  formatDate(date?: Date): string {
    if (!date) return '';
    return new Date(date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  getDay(date: Date): string {
    return new Date(date).getDate().toString().padStart(2, '0');
  }

  getMonth(date: Date): string {
    return new Date(date).toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
  }

  formatEventTime(start: Date, end: Date): string {
    const startDate = new Date(start);
    const endDate = new Date(end);
    const startTime = startDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    const endTime = endDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    return `${startTime} - ${endTime}`;
  }

  triggerFileInput(): void {
    // File input triggered via template reference
  }

  onAvatarChange($event: Event): void {
    const input = $event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      this.snackBar.open('Image must be under 1 MB', 'OK', { duration: 3000 });
      input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await this.auth.updateProfile({ avatarUrl: reader.result as string });
        this.snackBar.open('Photo updated', 'OK', { duration: 3000 });
      } catch {
        this.snackBar.open('Could not save photo', 'OK', { duration: 3000 });
      }
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  async saveProfile(): Promise<void> {
    if (this.profileForm.invalid) return;
    this.saving.set(true);
    try {
      const { firstName, lastName, emailNotifications } = this.profileForm.value;
      await this.auth.updateProfile({ firstName, lastName });
      localStorage.setItem(
        `cc_settings_${this.auth.currentUser()?.id}_emailNotifications`,
        emailNotifications,
      );
      this.snackBar.open('Profile saved', 'OK', { duration: 3000 });
    } catch {
      this.snackBar.open('Could not save profile', 'OK', { duration: 3000 });
    } finally {
      this.saving.set(false);
    }
  }

  resetForm(): void {
    const user = this.auth.currentUser();
    this.profileForm.patchValue({
      firstName: user?.firstName || '',
      lastName: user?.lastName || '',
      email: user?.email || '',
    });
  }

  async cancelRegistration(event: EventModel): Promise<void> {
    try {
      await this.eventService.cancelRegistration(event.id);
    } catch {
      this.snackBar.open('Could not cancel registration', 'OK', { duration: 3000 });
    }
  }
  async deleteAccount(): Promise<void> {
    if (confirm('Are you sure you want to delete your account? This cannot be undone.')) {
      await this.auth.deleteAccount();
    }
  }

  protected EventService = EventService;
}