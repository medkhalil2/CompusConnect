import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { FormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';
import { EventInput, EventService } from '../../../core/services/event.service';
import { ClubService } from '../../../core/services/club.service';
import { ToastService } from '../../../core/services/toast.service';
import { endAfterStart, httpUrl } from '../../../core/forms/validators';
import { apiErrorMessage } from '../../../core/api/error-message';
import { AuthService } from '../../../core/services/auth.service';
import { Club, EventCategory, EventStatus } from '../../../core/models';

/** A `Date` as the local wall-clock value a `datetime-local` input shows (`2030-05-02T09:15`). */
function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

@Component({
  selector: 'app-event-form',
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
    MatCheckboxModule,
    MatProgressSpinnerModule,
    MatChipsModule,
  ],
  template: `
  <div class="event-form-page">
    <header class="page-header">
      <h1 class="disp">{{ isEditing() ? 'Edit' : 'Create' }}<br><em>event</em></h1>
      <p class="subtitle">{{ isEditing() ? 'Update event details' : 'Create a new event for the campus community' }}</p>
    </header>

    <form [formGroup]="eventForm" (ngSubmit)="onSubmit()" class="event-form">
      <mat-card appearance="outlined" class="form-section">
        <mat-card-header>
          <mat-card-title>Basic Information</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Event Title</mat-label>
            <input matInput formControlName="title" required maxlength="100">
            <mat-icon matPrefix>title</mat-icon>
            @if (eventForm.get('title')?.hasError('required')) {
              <mat-error>Title is required</mat-error>
            }
            <mat-hint align="end">{{ eventForm.get('title')?.value?.length || 0 }}/100</mat-hint>
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Short Description</mat-label>
            <textarea matInput formControlName="shortDescription" rows="2" maxlength="200"></textarea>
            <mat-hint align="end">{{ eventForm.get('shortDescription')?.value?.length || 0 }}/200</mat-hint>
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Full Description</mat-label>
            <textarea matInput formControlName="description" rows="5" required></textarea>
            @if (eventForm.get('description')?.hasError('required')) {
              <mat-error>Description is required</mat-error>
            }
          </mat-form-field>

          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Category</mat-label>
              <mat-select formControlName="category" required>
                @for (cat of categories; track cat) {
                  <mat-option [value]="cat">{{ EventService.getCategoryLabel(cat) }}</mat-option>
                }
              </mat-select>
              @if (eventForm.get('category')?.hasError('required')) {
                <mat-error>Category is required</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Status</mat-label>
              <mat-select formControlName="status" required>
                @for (stat of statuses(); track stat) {
                  <mat-option [value]="stat">{{ EventService.getStatusLabel(stat) }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>

          @if (!isEditing() && (clubRequired || clubOptions().length > 0)) {
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>{{ clubRequired ? 'Club' : 'Club (optional)' }}</mat-label>
              <mat-select formControlName="clubId" [required]="clubRequired">
                @if (!clubRequired) {
                  <mat-option value="">No club</mat-option>
                }
                @for (club of clubOptions(); track club.id) {
                  <mat-option [value]="club.id">{{ club.name }}</mat-option>
                }
              </mat-select>
              <mat-icon matPrefix>groups</mat-icon>
              <mat-hint>Clubs you run as an officer or president</mat-hint>
              @if (eventForm.get('clubId')?.hasError('required')) {
                <mat-error>Choose the club this event is for</mat-error>
              }
            </mat-form-field>
          }
          @if (clubsError()) {
            <p class="form-error" role="alert">{{ clubsError() }}</p>
          }
        </mat-card-content>
      </mat-card>

      <mat-card appearance="outlined" class="form-section">
        <mat-card-header>
          <mat-card-title>Date and location</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Start Date & Time</mat-label>
              <input matInput type="datetime-local" formControlName="startDate" required>
              @if (eventForm.get('startDate')?.hasError('required')) {
                <mat-error>Start date is required</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>End Date & Time</mat-label>
              <input matInput type="datetime-local" formControlName="endDate" required>
              @if (eventForm.get('endDate')?.hasError('required')) {
                <mat-error>End date is required</mat-error>
              } @else if (eventForm.get('endDate')?.hasError('dateRange')) {
                <mat-error>End must be after the start</mat-error>
              }
            </mat-form-field>
          </div>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Location</mat-label>
            <input matInput formControlName="location" required placeholder="e.g., Main Campus Hall A">
            <mat-icon matPrefix>location_on</mat-icon>
            @if (eventForm.get('location')?.hasError('required')) {
              <mat-error>Location is required</mat-error>
            }
          </mat-form-field>

          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Max Capacity (optional)</mat-label>
              <input matInput type="number" formControlName="maxCapacity" min="1">
              <mat-icon matPrefix>people</mat-icon>
              <mat-hint>Leave empty for unlimited</mat-hint>
              @if (eventForm.get('maxCapacity')?.hasError('min')) {
                <mat-error>Capacity must be at least 1</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Meeting URL (for online events)</mat-label>
              <input matInput formControlName="meetingUrl" placeholder="https://zoom.us/...">
              <mat-icon matPrefix>videocam</mat-icon>
              @if (eventForm.get('meetingUrl')?.hasError('required')) {
                <mat-error>A meeting URL is required for an online event</mat-error>
              } @else if (eventForm.get('meetingUrl')?.hasError('url')) {
                <mat-error>Enter a valid http(s) URL</mat-error>
              }
            </mat-form-field>
          </div>

          <div class="checkbox-row">
            <mat-checkbox formControlName="isOnline">This is an online event</mat-checkbox>
            <mat-checkbox formControlName="waitlistEnabled">Enable waitlist when full</mat-checkbox>
          </div>
        </mat-card-content>
      </mat-card>

      <mat-card appearance="outlined" class="form-section">
        <mat-card-header>
          <mat-card-title>Tags</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <div class="tags-input">
            <mat-form-field appearance="outline" class="tag-field">
              <mat-label>Add tag</mat-label>
              <input matInput #tagInput (keydown.enter)="addTag(tagInput)" placeholder="Press Enter to add">
            </mat-form-field>
            <div class="tags-list">
              @for (tag of tags(); track tag) {
                <mat-chip (removed)="removeTag(tag)">{{ tag }}</mat-chip>
              }
            </div>
          </div>
        </mat-card-content>
      </mat-card>

      <div class="form-actions">
        <button mat-button type="button" routerLink="/events">Cancel</button>
        <button mat-raised-button color="primary" type="submit" [disabled]="eventForm.invalid || loading()">
          <mat-spinner diameter="20" *ngIf="loading()"></mat-spinner>
          <span>{{ isEditing() ? 'Update Event' : 'Create Event' }}</span>
        </button>
      </div>
    </form>
  </div>
  `,
  styles: [`
  :host { display: flex; flex: 1; flex-direction: column; }

  .event-form-page {
    flex: 1;
    background: var(--bg-page);
    color: var(--ink);
    font-family: var(--font-body);
    font-size: 15px;
    line-height: 1.45;
    padding: 24px 40px 64px;
  }
  .event-form-page > * { max-width: 860px; margin-left: auto; margin-right: auto; }

  .disp { font-family: var(--font-display); font-weight: 800; text-transform: uppercase; line-height: 0.86; margin: 0; }
  .page-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; margin-bottom: 24px; }
  .page-header h1 { font-size: clamp(48px, 7vw, 88px); color: var(--ink); }
  .page-header h1 em { font-style: normal; color: var(--hot); }
  .subtitle { margin: 0; color: var(--mute); text-align: right; max-width: 22em; }

  .event-form { display: flex; flex-direction: column; gap: 16px; }

  .form-section {
    overflow: visible;
    --mdc-outlined-card-container-color: var(--bg-card);
    --mdc-outlined-card-outline-color: var(--line);
    --mdc-outlined-card-container-shape: 12px;
    --mdc-outlined-card-outline-width: 1px;
    --mat-card-title-text-color: var(--ink);
    --mat-card-title-text-size: 18px;
    --mat-card-title-text-weight: 600;
    --mat-card-subtitle-text-color: var(--mute);
    color: var(--ink);
    padding: 8px 0 0;
  }
  .form-section mat-card-header { padding-bottom: 8px; }

  .full-width { width: 100%; }
  .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .form-section mat-card-content { padding-top: 8px; }
  .checkbox-row { margin-top: 12px; display: flex; gap: 24px; flex-wrap: wrap; }

  .form-error { margin: 0; color: var(--error, #ff8a8a); font-size: 14px; }

  .tags-input { display: flex; flex-direction: column; gap: 12px; }
  .tag-field { width: 300px; max-width: 100%; }
  .tags-list { display: flex; flex-wrap: wrap; gap: 8px; }

  .form-actions { display: flex; justify-content: flex-end; gap: 12px; padding-top: 8px; }
  .form-actions button { min-height: 44px; }
  .form-actions button[mat-button] { color: var(--ink); }
  .form-actions button[mat-raised-button] {
    min-width: 160px;
    --mdc-protected-button-container-color: #9E1B32;
    --mdc-protected-button-label-text-color: #ffffff;
    --mdc-protected-button-disabled-container-color: rgba(246, 238, 236, 0.12);
    --mdc-protected-button-disabled-label-text-color: var(--mute);
  }
  .event-form-page :is(a, button):focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }

  @media (max-width: 800px) {
    .event-form-page { padding: 16px 20px 48px; }
    .page-header { flex-direction: column; align-items: flex-start; }
    .subtitle { text-align: left; }
  }

  @media (max-width: 640px) {
    .form-row { grid-template-columns: 1fr; }
    .checkbox-row { flex-direction: column; gap: 8px; }
    .form-actions { flex-direction: column-reverse; }
    .form-actions button { width: 100%; }
  }
  `],
})
export class EventFormComponent {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private toast = inject(ToastService);
  private clubService = inject(ClubService);
  eventService = inject(EventService);
  auth = inject(AuthService);

  eventId = this.route.snapshot.paramMap.get('id');
  isEditing = signal(false);
  loading = signal(false);
  tags = signal<string[]>([]);

  categories: EventCategory[] = ['academic', 'social', 'sports', 'cultural', 'career', 'workshop', 'other'];
  /** The server creates only drafts and published events; cancelling or completing is an edit. */
  readonly statuses = computed((): EventStatus[] =>
    this.isEditing() ? ['draft', 'published', 'cancelled', 'completed'] : ['draft', 'published'],
  );

  /** Clubs this user runs as an officer or president: the only clubs they may create events for. */
  clubOptions = signal<Pick<Club, 'id' | 'name'>[]>([]);
  clubsError = signal('');
  /** Faculty and admins may create an event of their own; a student creates events only for a club they run. */
  readonly clubRequired = !(this.auth.isFaculty() || this.auth.isAdmin());

  /** `startDate`/`endDate` hold `datetime-local` values: the user's local date and time of day. */
  readonly eventForm = this.fb.group({
    title: ['', Validators.required],
    shortDescription: [''],
    description: ['', Validators.required],
    category: ['academic' as EventCategory, Validators.required],
    status: ['draft' as EventStatus, Validators.required],
    clubId: [''],
    startDate: ['', Validators.required],
    endDate: ['', [Validators.required, endAfterStart('startDate')]],
    location: ['', Validators.required],
    isOnline: [false],
    meetingUrl: ['', httpUrl],
    maxCapacity: [null as number | null, Validators.min(1)],
    waitlistEnabled: [true],
  });

  /** Settles once the club choices (new event) or the stored event (edit) are in the form. */
  readonly ready: Promise<void>;

  constructor() {
    // Cross-field rules the server also enforces; mirrored here so the user sees them before a round trip.
    this.eventForm.controls.startDate.valueChanges.subscribe(() => this.eventForm.controls.endDate.updateValueAndValidity());
    this.eventForm.controls.isOnline.valueChanges.subscribe(online => {
      const url = this.eventForm.controls.meetingUrl;
      url.setValidators(online ? [Validators.required, httpUrl] : [httpUrl]);
      url.updateValueAndValidity();
    });

    if (this.eventId) {
      this.isEditing.set(true);
      this.ready = this.loadEvent();
    } else {
      // The server answers 403 to a student's event without one of their clubs; the form asks for it first.
      if (this.clubRequired) {
        this.eventForm.controls.clubId.setValidators(Validators.required);
        this.eventForm.controls.clubId.updateValueAndValidity();
      }
      this.ready = this.loadClubs();
    }
  }

  private async loadClubs(): Promise<void> {
    const roles = this.auth.clubRoles();
    const runs = (clubId: string) => roles[clubId] === 'officer' || roles[clubId] === 'president';
    if (!Object.keys(roles).some(runs)) return;
    try {
      const clubs = (await this.clubService.getMyClubs()).filter(c => runs(c.id));
      this.clubOptions.set(clubs.map(({ id, name }) => ({ id, name })));
      if (this.clubRequired && clubs.length === 1) this.eventForm.controls.clubId.setValue(clubs[0]!.id);
    } catch (err) {
      this.clubsError.set(apiErrorMessage(err, 'Could not load the clubs you run. Reload the page to try again.'));
    }
  }

  async loadEvent(): Promise<void> {
    if (!this.eventId) return;
    try {
      const event = await this.eventService.getEvent(this.eventId);
      if (!event) {
        this.toast.error('Event not found', 'There is no event with this id to edit.');
        return;
      }
      this.eventForm.patchValue({
        title: event.title,
        shortDescription: event.shortDescription,
        description: event.description,
        category: event.category,
        status: event.status,
        startDate: toLocalInput(event.startDate),
        endDate: toLocalInput(event.endDate),
        location: event.location,
        isOnline: event.isOnline,
        meetingUrl: event.meetingUrl,
        maxCapacity: event.maxCapacity ?? null,
        waitlistEnabled: event.waitlistEnabled,
      });
      this.tags.set(event.tags);
    } catch (err) {
      this.toast.error('Could not load event', apiErrorMessage(err));
    }
  }

  addTag(input: HTMLInputElement): void {
    const value = input.value.trim();
    if (value && !this.tags().includes(value)) {
      this.tags.update(t => [...t, value]);
    }
    input.value = '';
  }

  removeTag(tag: string): void {
    this.tags.update(t => t.filter(t => t !== tag));
  }

  async onSubmit(): Promise<void> {
    if (this.eventForm.invalid || this.loading()) return;
    this.loading.set(true);
    try {
      const v = this.eventForm.getRawValue();
      // Every field picked by name: the server sets the organizer and the counters. An empty meetingUrl is
      // rejected, so "none" is no key; an empty capacity is `null`, which means unlimited.
      const data: Omit<EventInput, 'clubId'> = {
        title: v.title!,
        shortDescription: v.shortDescription ?? '',
        description: v.description!,
        category: v.category!,
        status: v.status!,
        startDate: new Date(v.startDate!),
        endDate: new Date(v.endDate!),
        location: v.location!,
        isOnline: !!v.isOnline,
        ...(v.meetingUrl && { meetingUrl: v.meetingUrl.trim() }),
        maxCapacity: v.maxCapacity ?? undefined,
        waitlistEnabled: !!v.waitlistEnabled,
        tags: this.tags(),
      };
      if (this.isEditing() && this.eventId) {
        // The club is fixed once the event exists; the server takes no clubId on update.
        await this.eventService.updateEvent(this.eventId, data);
      } else {
        await this.eventService.createEvent({ ...data, ...(v.clubId && { clubId: v.clubId }) });
      }
      this.router.navigate(['/events']);
    } catch (err) {
      this.toast.error('Could not save event', apiErrorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }

  protected EventService = EventService;
}