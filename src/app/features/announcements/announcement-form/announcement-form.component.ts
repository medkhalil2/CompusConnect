import { Component, inject, signal, computed } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { FormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';
import { AnnouncementService } from '../../../core/services/announcement.service';
import { AuthService } from '../../../core/services/auth.service';
import { ClubService } from '../../../core/services/club.service';
import { EventService } from '../../../core/services/event.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/api/error-message';
import { Announcement, AnnouncementType, Club, Event } from '../../../core/models';

/** Display order of the type select. */
const TYPE_ORDER: AnnouncementType[] = ['global', 'club', 'event', 'academic', 'emergency'];

@Component({
  selector: 'app-announcement-form',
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
    MatDatepickerModule,
    MatNativeDateModule,
    MatCheckboxModule,
    MatProgressSpinnerModule,
    MatChipsModule,
  ],
  template: `
  <div class="announcement-form-page">
    <header class="page-header">
      <div>
        <h1>{{ isEditing() ? 'Edit' : 'Create' }}<br><em>announcement</em></h1>
        <p class="subtitle">{{ isEditing() ? 'Update announcement details' : 'Post a new announcement to the campus community' }}</p>
      </div>
    </header>

    <form [formGroup]="announcementForm" (ngSubmit)="onSubmit()" class="announcement-form">
      <mat-card appearance="outlined" class="form-section">
        <mat-card-header>
          <mat-card-title>Content</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Title</mat-label>
            <input matInput formControlName="title" required maxlength="150">
            <mat-icon matPrefix>title</mat-icon>
            @if (announcementForm.get('title')?.hasError('required')) {
              <mat-error>Title is required</mat-error>
            }
            <mat-hint align="end">{{ announcementForm.get('title')?.value?.length || 0 }}/150</mat-hint>
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Content</mat-label>
            <textarea matInput formControlName="content" rows="8" required></textarea>
            @if (announcementForm.get('content')?.hasError('required')) {
              <mat-error>Content is required</mat-error>
            }
          </mat-form-field>

          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Type</mat-label>
              <mat-select formControlName="type" required>
                @for (type of shownTypes(); track type) {
                  <mat-option [value]="type">{{ AnnouncementService.getTypeLabel(type) }}</mat-option>
                }
              </mat-select>
              @if (announcementForm.get('type')?.hasError('required')) {
                <mat-error>Type is required</mat-error>
              }
              @if (isEditing()) {
                <mat-hint>The type and audience are fixed once published.</mat-hint>
              }
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Priority</mat-label>
              <mat-select formControlName="priority" required>
                <mat-option value="low">Low</mat-option>
                <mat-option value="normal">Normal</mat-option>
                <mat-option value="high">High</mat-option>
                <mat-option value="urgent">Urgent</mat-option>
              </mat-select>
            </mat-form-field>
          </div>

          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Publish At</mat-label>
              <input matInput [matDatepicker]="publishPicker" formControlName="publishAt" required>
              <mat-datepicker-toggle matSuffix [for]="publishPicker"></mat-datepicker-toggle>
              <mat-datepicker #publishPicker></mat-datepicker>
              @if (announcementForm.get('publishAt')?.hasError('required')) {
                <mat-error>Publish date is required</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Expire At (optional)</mat-label>
              <input matInput [matDatepicker]="expirePicker" formControlName="expireAt">
              <mat-datepicker-toggle matSuffix [for]="expirePicker"></mat-datepicker-toggle>
              <mat-datepicker #expirePicker></mat-datepicker>
            </mat-form-field>
          </div>

          <div class="checkbox-row">
            <mat-checkbox formControlName="isPinned">Pin to top of announcements</mat-checkbox>
          </div>
        </mat-card-content>
      </mat-card>

      @if (optionsError()) {
        <p class="options-error" role="alert">{{ optionsError() }}</p>
      }

      @if (!isEditing() && type() === 'club') {
        <mat-card appearance="outlined" class="form-section">
          <mat-card-header>
            <mat-card-title>Club</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Club this announcement is for</mat-label>
              <mat-select formControlName="clubId" required>
                @for (club of clubOptions(); track club.id) {
                  <mat-option [value]="club.id">{{ club.name }}</mat-option>
                }
              </mat-select>
              @if (announcementForm.get('clubId')?.hasError('required')) {
                <mat-error>Choose a club</mat-error>
              }
            </mat-form-field>
          </mat-card-content>
        </mat-card>
      }

      @if (!isEditing() && type() === 'event') {
        <mat-card appearance="outlined" class="form-section">
          <mat-card-header>
            <mat-card-title>Event</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Event this announcement is about</mat-label>
              <mat-select formControlName="eventId" required>
                @for (ev of eventOptions(); track ev.id) {
                  <mat-option [value]="ev.id">{{ ev.title }} ({{ ev.startDate | date: 'mediumDate' }})</mat-option>
                }
              </mat-select>
              @if (announcementForm.get('eventId')?.hasError('required')) {
                <mat-error>Choose an event</mat-error>
              }
            </mat-form-field>
          </mat-card-content>
        </mat-card>
      }

      <div class="form-actions">
        <button mat-button type="button" routerLink="/announcements">Cancel</button>
        <button mat-raised-button color="primary" type="submit" [disabled]="announcementForm.invalid || loading()">
          <mat-spinner diameter="20" *ngIf="loading()"></mat-spinner>
          <span>{{ isEditing() ? 'Update Announcement' : 'Publish Announcement' }}</span>
        </button>
      </div>
    </form>
  </div>
  `,
  styles: [`
  :host { display: block; font-family: var(--font-body); }
  .announcement-form-page { max-width: 800px; margin: 0 auto; padding: 24px 24px 64px; color: var(--ink); }
  .page-header { margin-bottom: 24px; }
  .page-header h1 {
    margin: 0 0 12px; font-family: var(--font-display); font-weight: 800; text-transform: uppercase;
    line-height: 0.86; font-size: clamp(48px, 7vw, 72px); color: var(--ink);
  }
  .page-header h1 em { font-style: normal; color: var(--hot); }
  .subtitle { margin: 0; color: var(--mute); font-size: 15px; }
  .announcement-form { display: flex; flex-direction: column; gap: 20px; }
  .form-section {
    overflow: visible; background: var(--bg-card); color: var(--ink);
    border: 1px solid var(--line); border-radius: 12px; box-shadow: none;
  }
  .form-section mat-card-title { font-size: 18px; font-weight: 600; color: var(--ink); }
  .form-section mat-card-header { padding-bottom: 8px; }
  .full-width { width: 100%; }
  .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .checkbox-row { margin-top: 8px; }
  .options-error { margin: 0; color: var(--hot); font-size: 14px; }
  .form-actions { display: flex; justify-content: flex-end; gap: 12px; padding-top: 8px; }
  .form-actions button { min-height: 40px; }
  .form-actions button[mat-button] { color: var(--ink); text-decoration: underline; text-decoration-color: var(--hot); text-underline-offset: 3px; }
  .form-actions button[mat-raised-button] { min-width: 180px; }
  @media (max-width: 640px) {
    .announcement-form-page { padding: 16px 16px 48px; }
    .form-row { grid-template-columns: 1fr; }
    .form-actions { flex-direction: column-reverse; }
    .form-actions button { width: 100%; }
  }
  `],
})
export class AnnouncementFormComponent {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private toast = inject(ToastService);
  private clubService = inject(ClubService);
  private eventService = inject(EventService);
  announcementService = inject(AnnouncementService);
  auth = inject(AuthService);

  announcementId = this.route.snapshot.paramMap.get('id');
  isEditing = signal(false);
  loading = signal(false);

  /** Clubs and events this user may post to, per the authorization matrix the server enforces. */
  clubOptions = signal<Pick<Club, 'id' | 'name'>[]>([]);
  eventOptions = signal<Pick<Event, 'id' | 'title' | 'startDate'>[]>([]);
  optionsError = signal('');
  /** The announcement being edited. Its type, club and event were fixed when it was created. */
  private original = signal<Announcement | null>(null);

  readonly announcementForm = this.fb.group({
    title: ['', Validators.required],
    content: ['', Validators.required],
    type: [null as AnnouncementType | null, Validators.required],
    priority: ['normal' as Announcement['priority'], Validators.required],
    publishAt: [new Date() as Date | null, Validators.required],
    expireAt: [null as Date | null],
    isPinned: [false],
    clubId: [''],
    eventId: [''],
  });

  readonly type = toSignal(this.announcementForm.controls.type.valueChanges, { initialValue: null });

  /**
   * Types this user may create: `global`, `academic` and `emergency` for faculty and admins; `club` with a
   * club to post to (one they run, or any for an admin); `event` with an event to post about.
   */
  readonly typeOptions = computed(() => {
    const broadcast = this.auth.isFaculty() || this.auth.isAdmin();
    return TYPE_ORDER.filter(t =>
      t === 'club' ? this.clubOptions().length > 0 : t === 'event' ? this.eventOptions().length > 0 : broadcast,
    );
  });

  /** While editing, the (disabled) select shows the type the announcement already has. */
  readonly shownTypes = computed(() => {
    const original = this.original();
    return original ? [original.type] : this.typeOptions();
  });

  /** Settles once the club and event choices are known. */
  readonly optionsLoaded: Promise<void>;
  /** Settles once the announcement being edited is in the form. */
  readonly loaded: Promise<void>;

  constructor() {
    this.announcementForm.controls.type.valueChanges.pipe(takeUntilDestroyed()).subscribe(type => this.requireAudience(type));
    if (this.announcementId) {
      this.isEditing.set(true);
      this.optionsLoaded = Promise.resolve();
      this.loaded = this.loadAnnouncement(this.announcementId);
    } else {
      this.optionsLoaded = this.loadOptions();
      this.loaded = Promise.resolve();
    }
  }

  /** A club post needs its club and an event post its event; the server rejects either one missing. */
  private requireAudience(type: AnnouncementType | null): void {
    const { clubId, eventId } = this.announcementForm.controls;
    clubId.setValidators(type === 'club' ? Validators.required : null);
    eventId.setValidators(type === 'event' ? Validators.required : null);
    clubId.updateValueAndValidity({ emitEvent: false });
    eventId.updateValueAndValidity({ emitEvent: false });
  }

  private async loadOptions(): Promise<void> {
    const isAdmin = this.auth.isAdmin();
    const roles = this.auth.clubRoles();
    const runs = (clubId: string) => roles[clubId] === 'officer' || roles[clubId] === 'president';
    const [clubs, events] = await Promise.allSettled([
      isAdmin
        ? this.clubService.getClubs({ limit: 100 }).then(page => page.data)
        : Object.keys(roles).some(runs) ? this.clubService.getMyClubs() : Promise.resolve([]),
      isAdmin
        ? this.eventService.getEvents({ dateFrom: new Date(), sortBy: 'startDate', sortOrder: 'asc', limit: 100 }).then(page => page.data)
        : this.eventService.getMyOrganizedEvents(),
    ]);
    if (clubs.status === 'fulfilled') {
      this.clubOptions.set(clubs.value.filter(c => c.approvalStatus === 'approved' && (isAdmin || runs(c.id))).map(({ id, name }) => ({ id, name })));
    }
    if (events.status === 'fulfilled') {
      this.eventOptions.set(events.value.filter(e => e.status !== 'cancelled').map(({ id, title, startDate }) => ({ id, title, startDate })));
    }
    if (clubs.status === 'rejected' || events.status === 'rejected') {
      this.optionsError.set('Some of the clubs or events you can post to could not be loaded. Reload the page to try again.');
    }
    // Start on a type this user may actually create.
    const type = this.announcementForm.controls.type;
    if (!type.value || !this.typeOptions().includes(type.value)) type.setValue(this.typeOptions()[0] ?? null);
  }

  private async loadAnnouncement(id: string): Promise<void> {
    try {
      const ann = await this.announcementService.getAnnouncement(id);
      if (!ann) {
        this.toast.error('Announcement not found', 'There is no announcement with this id to edit.');
        return;
      }
      this.original.set(ann);
      this.announcementForm.patchValue({
        title: ann.title,
        content: ann.content,
        type: ann.type,
        priority: ann.priority,
        publishAt: ann.publishAt,
        expireAt: ann.expireAt ?? null,
        isPinned: ann.isPinned,
        clubId: ann.clubId ?? '',
        eventId: ann.eventId ?? '',
      });
      // Fixed at creation: the server ignores them on update, so the form does not pretend they can change.
      for (const key of ['type', 'clubId', 'eventId'] as const) this.announcementForm.controls[key].disable();
    } catch (err) {
      this.toast.error('Could not load announcement', apiErrorMessage(err));
    }
  }

  async onSubmit(): Promise<void> {
    if (this.announcementForm.invalid || this.loading()) return;
    this.loading.set(true);
    try {
      const v = this.announcementForm.getRawValue();
      // Every field picked by name: the server sets the author, and an empty id is not an id.
      const fields = { title: v.title!, content: v.content!, priority: v.priority!, isPinned: !!v.isPinned, publishAt: v.publishAt! };
      if (this.isEditing() && this.announcementId) {
        // An empty expiry clears it.
        await this.announcementService.updateAnnouncement(this.announcementId, { ...fields, expireAt: v.expireAt ?? undefined });
      } else {
        const type = v.type!;
        await this.announcementService.createAnnouncement({
          ...fields,
          type,
          ...(v.expireAt && { expireAt: v.expireAt }),
          ...(type === 'club' && { clubId: v.clubId! }),
          ...(type === 'event' && { eventId: v.eventId! }),
        });
      }
      this.router.navigate(['/announcements']);
    } catch (err) {
      this.toast.error('Could not save announcement', apiErrorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }

  protected AnnouncementService = AnnouncementService;
}