import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';
import { AnnouncementService } from '../../../core/services/announcement.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/api/error-message';
import { Announcement, AnnouncementType } from '../../../core/models';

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
    MatProgressSpinnerModule,
    MatChipsModule,
  ],
  template: `
  <div class="announcement-form-page">
    <header class="page-header">
      <div>
        <h1>{{ isEditing() ? 'Edit Announcement' : 'Create Announcement' }}</h1>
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
                @for (type of types; track type) {
                  <mat-option [value]="type">{{ AnnouncementService.getTypeLabel(type) }}</mat-option>
                }
              </mat-select>
              @if (announcementForm.get('type')?.hasError('required')) {
                <mat-error>Type is required</mat-error>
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

      @if (auth.isClubAdmin() || auth.isAdmin() || auth.isFaculty()) {
        <mat-card appearance="outlined" class="form-section">
          <mat-card-header>
            <mat-card-title>Targeting (optional)</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Club (for club announcements)</mat-label>
              <mat-select formControlName="clubId">
                <mat-option value="">Global Announcement</mat-option>
                @for (club of clubs(); track club.id) {
                  <mat-option [value]="club.id">{{ club.name }}</mat-option>
                }
              </mat-select>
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
  .announcement-form-page {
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

  .announcement-form {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .form-section {
    overflow: visible;
  }

  .full-width {
    width: 100%;
  }

  .form-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }

  .checkbox-row {
    margin-top: 8px;
  }

  .form-actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    padding-top: 8px;
  }

  .form-actions button[mat-raised-button] {
    min-width: 180px;
  }

  @media (max-width: 640px) {
    .form-row {
      grid-template-columns: 1fr;
    }
  }
  `],
})
export class AnnouncementFormComponent {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private toast = inject(ToastService);
  announcementService = inject(AnnouncementService);
  auth = inject(AuthService);

  announcementId = this.route.snapshot.paramMap.get('id');
  isEditing = signal(false);
  loading = signal(false);

  types: AnnouncementType[] = ['global', 'club', 'event', 'academic', 'emergency'];

  clubs = computed(() => this.announcementService.announcements()
    .filter(a => a.clubId)
    .reduce((acc, a) => {
      if (a.clubId && !acc.find(c => c.id === a.clubId)) {
        acc.push({ id: a.clubId!, name: a.clubName! });
      }
      return acc;
    }, [] as { id: string; name: string }[])
  );

  announcementForm: FormGroup;

  constructor() {
    this.announcementForm = this.fb.group({
      title: ['', Validators.required],
      content: ['', Validators.required],
      type: ['global' as AnnouncementType, Validators.required],
      priority: ['normal' as Announcement['priority'], Validators.required],
      publishAt: [new Date(), Validators.required],
      expireAt: [null],
      isPinned: [false],
      clubId: [''],
    });

    if (this.announcementId) {
      this.isEditing.set(true);
      this.loadAnnouncement();
    }
  }

  async loadAnnouncement(): Promise<void> {
    if (!this.announcementId) return;
    try {
      const ann = await this.announcementService.getAnnouncement(this.announcementId);
      if (!ann) {
        this.toast.error('Announcement not found', 'There is no announcement with this id to edit.');
        return;
      }
      this.announcementForm.patchValue({
        title: ann.title,
        content: ann.content,
        type: ann.type,
        priority: ann.priority,
        publishAt: new Date(ann.publishAt),
        expireAt: ann.expireAt ? new Date(ann.expireAt) : null,
        isPinned: ann.isPinned,
        clubId: ann.clubId || '',
      });
    } catch (err) {
      this.toast.error('Could not load announcement', apiErrorMessage(err));
    }
  }

  async onSubmit(): Promise<void> {
    if (this.announcementForm.invalid || this.loading()) return;
    this.loading.set(true);
    try {
      const user = this.auth.currentUser();
      if (!user) throw new Error('Not authenticated');

      const data = {
        ...this.announcementForm.value,
        authorId: user.id,
        authorName: `${user.firstName} ${user.lastName}`,
        authorRole: user.role,
        clubName: this.clubs().find((c: { id: string; name: string }) => c.id === this.announcementForm.value.clubId)?.name,
      };

      if (this.isEditing() && this.announcementId) {
        await this.announcementService.updateAnnouncement(this.announcementId, data);
      } else {
        await this.announcementService.createAnnouncement(data);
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