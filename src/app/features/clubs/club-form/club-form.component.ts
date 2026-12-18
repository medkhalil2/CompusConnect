import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';
import { ClubInput, ClubService } from '../../../core/services/club.service';
import { ToastService } from '../../../core/services/toast.service';
import { httpUrl } from '../../../core/forms/validators';
import { apiErrorMessage } from '../../../core/api/error-message';

@Component({
  selector: 'app-club-form',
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
  <div class="club-form-page">
    <header class="page-header">
      <div>
        <h1>{{ isEditing() ? 'Edit Club' : 'Create Club' }}</h1>
        <p class="subtitle">{{ isEditing() ? 'Update club details' : 'Create a new club for the campus community' }}</p>
      </div>
    </header>

    <form [formGroup]="clubForm" (ngSubmit)="onSubmit()" class="club-form">
      <mat-card appearance="outlined" class="form-section">
        <mat-card-header>
          <mat-card-title>Basic Information</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Club Name</mat-label>
            <input matInput formControlName="name" required maxlength="100">
            <mat-icon matPrefix>groups</mat-icon>
            @if (clubForm.get('name')?.hasError('required')) {
              <mat-error>Name is required</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Short Description</mat-label>
            <textarea matInput formControlName="shortDescription" rows="2" maxlength="200"></textarea>
            <mat-hint align="end">{{ clubForm.get('shortDescription')?.value?.length || 0 }}/200</mat-hint>
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Full Description</mat-label>
            <textarea matInput formControlName="description" rows="5" required></textarea>
            @if (clubForm.get('description')?.hasError('required')) {
              <mat-error>Description is required</mat-error>
            }
          </mat-form-field>

          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Category</mat-label>
              <input matInput formControlName="category" required placeholder="e.g., Technology, Arts, Sports">
              <mat-icon matPrefix>category</mat-icon>
              @if (clubForm.get('category')?.hasError('required')) {
                <mat-error>Category is required</mat-error>
              }
            </mat-form-field>
          </div>
        </mat-card-content>
      </mat-card>

      <mat-card appearance="outlined" class="form-section">
        <mat-card-header>
          <mat-card-title>Settings</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <div class="checkbox-row">
            <mat-checkbox formControlName="isPublic">Public club (anyone can discover)</mat-checkbox>
            <mat-checkbox formControlName="requiresApproval">Require approval to join</mat-checkbox>
          </div>
        </mat-card-content>
      </mat-card>

      <mat-card appearance="outlined" class="form-section">
        <mat-card-header>
          <mat-card-title>Social Links (optional)</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Website</mat-label>
              <input matInput formControlName="website" placeholder="https://example.com">
              <mat-icon matPrefix>language</mat-icon>
              @if (clubForm.get('website')?.hasError('url')) {
                <mat-error>Enter a valid http(s) URL</mat-error>
              }
            </mat-form-field>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Instagram</mat-label>
              <input matInput formControlName="instagram" placeholder="@clubname">
              <mat-icon matPrefix>camera_alt</mat-icon>
            </mat-form-field>
          </div>
          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>LinkedIn</mat-label>
              <input matInput formControlName="linkedin" placeholder="club-name">
              <mat-icon matPrefix>work</mat-icon>
            </mat-form-field>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Discord</mat-label>
              <input matInput formControlName="discord" placeholder="https://discord.gg/...">
              <mat-icon matPrefix>chat</mat-icon>
              @if (clubForm.get('discord')?.hasError('url')) {
                <mat-error>Enter a valid http(s) URL</mat-error>
              }
            </mat-form-field>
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
        <button mat-button type="button" routerLink="/clubs">Cancel</button>
        <button mat-raised-button color="primary" type="submit" [disabled]="clubForm.invalid || loading()">
          <mat-spinner diameter="20" *ngIf="loading()"></mat-spinner>
          <span>{{ isEditing() ? 'Update Club' : 'Create Club' }}</span>
        </button>
      </div>
    </form>
  </div>
  `,
  styles: [`
  :host { display: block; }
  .club-form-page { max-width: 800px; margin: 0 auto; padding: 24px 28px 48px; color: var(--ink); }
  .page-header { margin-bottom: 28px; }
  .page-header h1 {
    font-family: var(--font-display); font-weight: 800; text-transform: uppercase; line-height: 0.86;
    font-size: clamp(48px, 7vw, 80px); margin: 0 0 14px; color: var(--ink);
  }
  .subtitle { margin: 0; color: var(--mute); font-size: 15px; }
  .club-form { display: flex; flex-direction: column; gap: 20px; }
  .form-section.mat-mdc-card {
    overflow: visible; background: var(--bg-card); color: var(--ink); border: 1px solid var(--line); border-radius: 12px; box-shadow: none;
  }
  .form-section .mat-mdc-card-title { font-size: 18px; font-weight: 600; color: var(--ink); }
  .form-section .mat-mdc-card-header { padding-top: 20px; padding-bottom: 8px; }
  .form-section .mat-mdc-card-content { padding-top: 8px; }
  .full-width { width: 100%; }
  .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .checkbox-row { display: flex; flex-direction: column; gap: 4px; color: var(--ink); }
  .tags-input { display: flex; flex-direction: column; gap: 12px; }
  .tag-field { width: 300px; max-width: 100%; }
  .tags-list { display: flex; flex-wrap: wrap; gap: 8px; }
  .form-actions { display: flex; justify-content: flex-end; gap: 12px; padding-top: 8px; }
  .form-actions button { min-height: 44px; }
  .form-actions button[mat-button] { color: var(--ink); }
  .form-actions button[mat-raised-button] { min-width: 160px; }
  .form-actions button[mat-raised-button]:not(:disabled) { background: var(--burgundy); color: #fff; }
  @media (max-width: 640px) {
    .form-row { grid-template-columns: 1fr; gap: 0; }
    .club-form-page { padding: 16px 16px 36px; }
    .page-header h1 { font-size: 48px; }
    .form-actions { flex-direction: column-reverse; }
    .form-actions button { width: 100%; }
  }
  `],
})
export class ClubFormComponent {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private toast = inject(ToastService);
  clubService = inject(ClubService);

  clubId = this.route.snapshot.paramMap.get('id');
  isEditing = signal(false);
  loading = signal(false);
  tags = signal<string[]>([]);

  clubForm: FormGroup;

  constructor() {
    this.clubForm = this.fb.group({
      name: ['', Validators.required],
      shortDescription: [''],
      description: ['', Validators.required],
      category: ['', Validators.required],
      isPublic: [true],
      requiresApproval: [false],
      website: ['', httpUrl],
      instagram: [''],
      linkedin: [''],
      discord: ['', httpUrl],
    });

    if (this.clubId) {
      this.isEditing.set(true);
      this.loadClub();
    }
  }

  async loadClub(): Promise<void> {
    if (!this.clubId) return;
    try {
      const club = await this.clubService.getClub(this.clubId);
      if (!club) {
        this.toast.error('Club not found', 'There is no club with this id to edit.');
        return;
      }
      this.clubForm.patchValue({
        name: club.name,
        shortDescription: club.shortDescription,
        description: club.description,
        category: club.category,
        isPublic: club.isPublic,
        requiresApproval: club.requiresApproval,
        website: club.socialLinks?.website,
        instagram: club.socialLinks?.instagram,
        linkedin: club.socialLinks?.linkedin,
        discord: club.socialLinks?.discord,
      });
      this.tags.set(club.tags);
    } catch (err) {
      this.toast.error('Could not load club', apiErrorMessage(err));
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
    if (this.clubForm.invalid || this.loading()) return;
    this.loading.set(true);
    try {
      const v = this.clubForm.value;
      // Only what the server accepts: it sets the president, the member count and the approval state itself.
      const data: ClubInput = {
        name: v.name,
        shortDescription: v.shortDescription ?? '',
        description: v.description,
        category: v.category,
        isPublic: v.isPublic,
        requiresApproval: v.requiresApproval,
        tags: this.tags(),
        socialLinks: {
          website: v.website || undefined,
          instagram: v.instagram || undefined,
          linkedin: v.linkedin || undefined,
          discord: v.discord || undefined,
        },
      };

      // Editing a rejected club resubmits it; the server answers with the club back in review.
      const saved = this.isEditing() && this.clubId
        ? await this.clubService.updateClub(this.clubId, data)
        : await this.clubService.createClub(data);
      // Its page says where it stands: live, or awaiting an administrator's review.
      this.router.navigate(['/clubs', saved.id]);
    } catch (err) {
      this.toast.error('Could not save club', apiErrorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }
}