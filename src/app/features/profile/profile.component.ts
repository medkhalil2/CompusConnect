import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../../core/services/auth.service';
import { EventService } from '../../core/services/event.service';
import { ClubService } from '../../core/services/club.service';
import { NotificationService } from '../../core/services/notification.service';
import { apiErrorMessage } from '../../core/api/error-message';
import { Event as EventModel } from '../../core/models';
@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatTabsModule,
  ],
  template: `
  <div class="profile-page">
    <header class="page-header">
      <h1>Profile</h1>
    </header>

    <mat-tab-group class="profile-tabs" animationDuration="0ms">
      <mat-tab label="Overview">
        <div class="tab-content">
          <section class="id-card" aria-label="Student identity">
            <div class="id-photo" [style.background-image]="'url(' + (auth.currentUser()?.avatarUrl || '') + ')'">
              @if (!auth.currentUser()?.avatarUrl) { <mat-icon>person</mat-icon> }
            </div>
            <div class="id-body">
              <p class="caption">Episup University</p>
              <h2>{{ auth.currentUser()?.firstName }} {{ auth.currentUser()?.lastName }}</h2>
              <p class="id-email">{{ auth.currentUser()?.email }}</p>
              <dl class="id-meta">
                <div><dt class="caption">Role</dt><dd>{{ getRoleLabel() }}</dd></div>
                <div><dt class="caption">Member since</dt><dd>{{ formatDate(auth.currentUser()?.createdAt) }}</dd></div>
              </dl>
            </div>
            <button type="button" class="btn-quiet" (click)="fileInput.click()">Change photo</button>
            <input #fileInput type="file" accept="image/*" (change)="onAvatarChange($event)" hidden>
          </section>

          <dl class="stats">
            <div class="stat">
              <dt>Registered events</dt>
              <dd>{{ myEvents().length }}</dd>
            </div>
            <div class="stat">
              <dt>Joined clubs</dt>
              <dd>{{ myClubs().length }}</dd>
            </div>
            <div class="stat">
              <dt>Unread notifications</dt>
              <dd>{{ notificationService.unreadCount() }}</dd>
            </div>
          </dl>
        </div>
      </mat-tab>

      <mat-tab label="My events">
        <div class="tab-content">
          @if (myEvents().length > 0) {
            <div class="rows">
              @for (event of myEvents(); track event.id) {
                <a routerLink="/events/{{ event.id }}" class="row">
                  <div class="event-date">
                    <span class="day">{{ getDay(event.startDate) }}</span>
                    <span class="month">{{ getMonth(event.startDate) }}</span>
                  </div>
                  <div class="row-main">
                    <h3>{{ event.title }}</h3>
                    <p class="meta">
                      {{ formatEventTime(event.startDate, event.endDate) }}
                      <span class="dot" aria-hidden="true"></span>
                      {{ event.location }}
                    </p>
                    @if (event.tags.length) {
                      <p class="tags">
                        @for (tag of event.tags.slice(0, 3); track tag) { <span>{{ tag }}</span> }
                      </p>
                    }
                  </div>
                  <button type="button" class="btn-quiet" [attr.aria-label]="'Cancel registration for ' + event.title"
                          (click)="$event.preventDefault(); $event.stopPropagation(); cancelRegistration(event)">
                    Cancel
                  </button>
                </a>
              }
            </div>
          } @else {
            <div class="empty">
              <h3>No registered events</h3>
              <p>Events you register for appear here.</p>
              <a class="btn-primary" routerLink="/events">Browse events</a>
            </div>
          }
        </div>
      </mat-tab>

      <mat-tab label="My clubs">
        <div class="tab-content">
          @if (myClubs().length > 0) {
            <div class="rows">
              @for (club of myClubs(); track club.id) {
                <a routerLink="/clubs/{{ club.id }}" class="row">
                  <div class="club-logo" [style.background-image]="'url(' + (club.logoUrl || '') + ')'">
                    @if (!club.logoUrl) { <mat-icon>groups</mat-icon> }
                  </div>
                  <div class="row-main">
                    <h3>{{ club.name }}</h3>
                    <p class="meta">{{ club.memberCount }} members<span class="dot" aria-hidden="true"></span>{{ getRole(club.id) }}</p>
                  </div>
                  <mat-icon class="chev">chevron_right</mat-icon>
                </a>
              }
            </div>
          } @else {
            <div class="empty">
              <h3>No clubs joined</h3>
              <p>Clubs you join appear here.</p>
              <a class="btn-primary" routerLink="/clubs">Browse clubs</a>
            </div>
          }
        </div>
      </mat-tab>

      <mat-tab label="Settings">
        <div class="tab-content">
          <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="settings-form">
            <h3>Personal information</h3>
            <div class="form-row">
              <mat-form-field appearance="outline" class="full-width">
                <mat-label>First name</mat-label>
                <input matInput formControlName="firstName" required>
                @if (profileForm.get('firstName')?.hasError('required')) {
                  <mat-error>First name is required</mat-error>
                }
              </mat-form-field>
              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Last name</mat-label>
                <input matInput formControlName="lastName" required>
                @if (profileForm.get('lastName')?.hasError('required')) {
                  <mat-error>Last name is required</mat-error>
                }
              </mat-form-field>
            </div>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Email</mat-label>
              <input matInput type="email" formControlName="email" readonly>
              <mat-hint>Your email is your sign-in and cannot be changed here</mat-hint>
            </mat-form-field>

            <div class="form-actions">
              <button type="button" class="btn-quiet" (click)="resetForm()">Cancel</button>
              <button type="submit" class="btn-primary" [disabled]="profileForm.invalid || saving()">
                {{ saving() ? 'Saving' : 'Save changes' }}
              </button>
            </div>
          </form>

          <section class="danger-zone">
            <div>
              <h3>Delete account</h3>
              <p>Permanently deletes your account. This cannot be undone.</p>
            </div>
            <button type="button" class="btn-danger" (click)="deleteAccount()">Delete account</button>
          </section>
        </div>
      </mat-tab>
    </mat-tab-group>
  </div>
  `,
  styles: [`
  :host {
    display: block;
    --ink-2: var(--mute);
    --ink-3: var(--mute);
    --hairline: var(--line);
    --ease: ease;
  }

  .profile-page { max-width: 1280px; margin: 0 auto; padding: 32px 0 64px; color: var(--ink); }

  .page-header { margin-bottom: 24px; }
  .page-header h1 {
    margin: 0; font-family: var(--font-display); font-weight: 800; text-transform: uppercase; line-height: 0.86;
    font-size: clamp(48px, 7vw, 88px); color: var(--ink);
  }

  .caption { margin: 0; font-size: 13px; line-height: 16px; font-weight: 500; color: var(--mute); }

  .profile-tabs {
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
    overflow: hidden;
  }
  ::ng-deep .profile-tabs .mat-mdc-tab-header { background: transparent; }
  ::ng-deep .profile-tabs .mat-mdc-tab { min-width: 0; height: 48px; padding: 0 20px; }
  ::ng-deep .profile-tabs .mat-mdc-tab-header { padding: 0 4px; }
  ::ng-deep .profile-tabs .mat-mdc-tab-body-wrapper { background: transparent; }

  .tab-content { padding: 24px; }

  .btn-primary, .btn-quiet, .btn-danger {
    display: inline-flex; align-items: center; justify-content: center; height: 36px; min-height: 36px;
    padding: 0 16px; border-radius: 8px; font: inherit; font-size: 14px; font-weight: 600; line-height: 1;
    text-decoration: none; white-space: nowrap; flex-shrink: 0; cursor: pointer;
    transition: color 0.2s ease, background-color 0.2s ease, border-color 0.2s ease, opacity 0.2s ease;
  }
  .btn-primary { background: var(--burgundy); color: #fff; border: 1px solid var(--burgundy); }
  .btn-primary:hover:not(:disabled) { background: #b32039; border-color: #b32039; }
  .btn-primary:disabled { opacity: 0.55; cursor: not-allowed; }
  .btn-quiet { background: transparent; color: var(--ink); border: 1.5px solid var(--hot); }
  .btn-quiet:hover { background: var(--hot); color: var(--bg-page); }
  .btn-danger { background: transparent; color: #ff8a8a; border: 1.5px solid #ff8a8a; }
  .btn-danger:hover { background: #ff8a8a; color: var(--bg-page); }
  .btn-primary:focus-visible, .btn-quiet:focus-visible, .btn-danger:focus-visible,
  .row:focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }

  /* Identity card */
  .id-card {
    display: grid; grid-template-columns: 140px 1fr auto; align-items: end; column-gap: 28px;
    padding: 0; background: transparent; border: 0;
  }
  .id-photo {
    width: 140px; height: 175px; border-radius: 12px; background-color: rgba(246, 238, 236, 0.08);
    background-size: cover; background-position: center; display: flex; align-items: center;
    justify-content: center; color: var(--mute); border: 1px solid var(--line);
  }
  .id-photo mat-icon { font-size: 48px; width: 48px; height: 48px; }
  .id-body h2 {
    margin: 6px 0 8px; font-family: var(--font-display); font-weight: 800; text-transform: uppercase;
    line-height: 0.86; font-size: clamp(44px, 6vw, 72px); color: var(--ink);
  }
  .id-email { margin: 0 0 20px; font-size: 15px; line-height: 20px; color: var(--mute); }
  .id-meta { display: flex; gap: 32px; margin: 0; }
  .id-meta dt { margin-bottom: 4px; }
  .id-meta dd { margin: 0; font-size: 15px; line-height: 20px; font-weight: 600; color: var(--ink); }
  .id-card .btn-quiet { align-self: end; }

  /* Stats */
  .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin: 32px 0 0; }
  .stat { padding: 20px; border: 1px solid var(--line); border-radius: 12px; background: rgba(246, 238, 236, 0.03); }
  .stat dt { font-size: 13px; line-height: 20px; color: var(--mute); order: 2; }
  .stat { display: flex; flex-direction: column; }
  .stat dd {
    order: 1; margin: 0 0 6px; font-family: var(--font-display); font-weight: 800; font-size: 64px; line-height: 0.9;
    color: var(--ink); font-variant-numeric: tabular-nums;
  }

  /* Lists */
  .rows { display: flex; flex-direction: column; }
  .row {
    display: flex; align-items: center; gap: 16px; padding: 16px 8px; margin: 0 -8px; border-radius: 8px;
    border-bottom: 1px solid var(--line); text-decoration: none; color: inherit; transition: background-color 0.2s ease;
  }
  .row:last-child { border-bottom-color: transparent; }
  .row:hover { background: rgba(246, 238, 236, 0.05); }
  .row:hover h3 { color: var(--hot); }

  .event-date {
    display: flex; flex-direction: column; align-items: center; justify-content: center; width: 64px; height: 64px;
    border-radius: 8px; background: transparent; border-left: 3px solid var(--hot); color: var(--ink); flex-shrink: 0;
  }
  .event-date .day { font-family: var(--font-display); font-weight: 900; font-size: 36px; line-height: 0.85; font-variant-numeric: tabular-nums; }
  .event-date .month { margin-top: 4px; font-size: 13px; font-weight: 600; line-height: 14px; color: var(--hot); }

  .row-main { flex: 1; min-width: 0; }
  .row-main h3 { margin: 0 0 4px; font-size: 17px; line-height: 24px; font-weight: 600; color: var(--ink); transition: color 0.2s ease; }
  .meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0; font-size: 14px; line-height: 20px; color: var(--mute); }
  .dot { width: 3px; height: 3px; border-radius: 50%; background: var(--mute); }
  .tags { display: flex; flex-wrap: wrap; gap: 12px; margin: 8px 0 0; font-size: 13px; line-height: 16px; color: var(--mute); }

  .club-logo {
    width: 64px; height: 64px; border-radius: 8px; background-color: rgba(246, 238, 236, 0.08);
    background-size: cover; background-position: center; display: flex; align-items: center;
    justify-content: center; color: var(--mute); flex-shrink: 0;
  }
  .club-logo mat-icon { font-size: 24px; width: 24px; height: 24px; }
  .chev { color: var(--mute); }

  /* Settings */
  .settings-form { display: flex; flex-direction: column; gap: 16px; max-width: 560px; }
  .settings-form h3 { margin: 0 0 4px; font-size: 18px; line-height: 24px; font-weight: 600; color: var(--ink); }
  .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .full-width { width: 100%; }
  .form-actions { display: flex; justify-content: flex-end; gap: 8px; }

  .danger-zone {
    display: flex; align-items: center; justify-content: space-between; gap: 24px; margin-top: 32px;
    padding-top: 24px; border-top: 1px solid var(--line); max-width: 560px;
  }
  .danger-zone h3 { margin: 0 0 4px; font-size: 16px; line-height: 24px; font-weight: 600; color: var(--ink); }
  .danger-zone p { margin: 0; font-size: 14px; line-height: 20px; color: var(--mute); }

  .empty { display: flex; flex-direction: column; align-items: flex-start; padding: 24px 0; }
  .empty h3 { margin: 0 0 4px; font-size: 18px; line-height: 24px; font-weight: 600; color: var(--ink); }
  .empty p { margin: 0 0 20px; font-size: 14px; line-height: 20px; color: var(--mute); }

  @media (prefers-reduced-motion: reduce) {
    .btn-primary, .btn-quiet, .btn-danger, .row, .row-main h3 { transition: none; }
  }

  @media (max-width: 768px) {
    .profile-page { padding: 24px 16px 48px; }
    .tab-content { padding: 16px; }
    .id-card { grid-template-columns: 96px 1fr; row-gap: 16px; column-gap: 16px; align-items: start; }
    .id-photo { width: 96px; height: 120px; }
    .id-card .btn-quiet { grid-column: 1 / -1; justify-self: start; }
    .id-meta { flex-direction: column; gap: 12px; }
    .stats { grid-template-columns: 1fr; }
    .form-row { grid-template-columns: 1fr; }
    .danger-zone { flex-direction: column; align-items: flex-start; }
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
    this.profileForm = this.fb.group({
      firstName: [user?.firstName || '', Validators.required],
      lastName: [user?.lastName || '', Validators.required],
      email: [user?.email || ''],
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
        await this.auth.updateProfile({ avatarUrl: await this.downscale(reader.result as string) });
        this.snackBar.open('Photo updated', 'OK', { duration: 3000 });
      } catch {
        this.snackBar.open('Could not save photo', 'OK', { duration: 3000 });
      }
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  /** Shrinks a photo to a 256px JPEG so it fits the API's avatar size limit. */
  private downscale(src: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const side = 256;
        const scale = Math.min(1, side / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('canvas unavailable'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => reject(new Error('unreadable image'));
      img.src = src;
    });
  }

  async saveProfile(): Promise<void> {
    if (this.profileForm.invalid) return;
    this.saving.set(true);
    try {
      const { firstName, lastName } = this.profileForm.value;
      await this.auth.updateProfile({ firstName, lastName });
      this.snackBar.open('Profile saved', 'OK', { duration: 3000 });
    } catch (err) {
      this.snackBar.open(apiErrorMessage(err, 'Could not save profile'), 'OK', { duration: 5000 });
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
    if (!confirm('Are you sure you want to delete your account? This cannot be undone.')) return;
    try {
      await this.auth.deleteAccount();
    } catch (err) {
      // 409 SOLE_PRESIDENT names the clubs that still need a president.
      this.snackBar.open(apiErrorMessage(err, 'Could not delete your account'), 'OK', { duration: 8000 });
    }
  }

  protected EventService = EventService;
}