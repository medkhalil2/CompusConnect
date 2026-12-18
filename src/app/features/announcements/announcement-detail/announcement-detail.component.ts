import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips'  
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../../core/services/auth.service';
import { AnnouncementService } from '../../../core/services/announcement.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/api/error-message';
import { Announcement, AnnouncementType } from '../../../core/models';

@Component({
  selector: 'app-announcement-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatDividerModule,
    MatProgressSpinnerModule,
    MatMenuModule,
    MatTooltipModule,
  ],
  template: `
  <div class="announcement-detail-page">
    @if (isLoading()) {
      <div class="loading-state">
        <mat-spinner diameter="40"></mat-spinner>
        <p>Loading announcement...</p>
      </div>
    } @else if (loadError()) {
      <div class="not-found" role="alert" data-testid="announcement-load-error">
        <mat-icon>error_outline</mat-icon>
        <h2>Could not load this announcement</h2>
        <p>{{ loadError() }}</p>
        <button mat-raised-button color="primary" (click)="loadAnnouncement()">Try again</button>
      </div>
    } @else if (announcement()) {
      <article class="announcement-detail" [class.pinned]="announcement()!.isPinned" [class.emergency]="announcement()!.type === 'emergency'">
        <header class="announcement-header">
          <div class="header-badges">
            <span class="type-badge" [class.emergency]="announcement()!.type === 'emergency'">
              <mat-icon>{{ getAnnouncementIcon(announcement()!.type) }}</mat-icon>
              {{ AnnouncementService.getTypeLabel(announcement()!.type) }}
            </span>
            <span class="priority-badge" [class.hot]="announcement()!.priority === 'high' || announcement()!.priority === 'urgent'">
              {{ announcement()!.priority | titlecase }}
            </span>
            @if (announcement()!.isPinned) {
              <span class="pinned-badge">
                <mat-icon>push_pin</mat-icon>
                Pinned
              </span>
            }
          </div>
          <h1>{{ announcement()!.title }}</h1>
          <div class="header-meta">
            <span><mat-icon>person</mat-icon>{{ announcement()!.authorName }} ({{ getRoleLabel(announcement()!.authorRole) }})</span>
            <span><mat-icon>schedule</mat-icon>{{ formatDate(announcement()!.publishAt) }}</span>
            @if (announcement()!.clubName) {
              <span><mat-icon>groups</mat-icon>{{ announcement()!.clubName }}</span>
            }
            @if (announcement()!.expireAt) {
              <span class="expires" [class.soon]="isExpiringSoon(announcement()!.expireAt!)">
                Expires {{ formatDate(announcement()!.expireAt!) }}
              </span>
            }
          </div>
        </header>

        <mat-divider></mat-divider>

        <div class="announcement-content">
          <div class="content-body">{{ announcement()!.content }}</div>

          @if (announcement()!.attachments?.length) {
            <h3>Attachments</h3>
            <div class="attachment-list">
              @for (att of announcement()!.attachments; track att.id) {
                <a [href]="att.url" target="_blank" rel="noopener" class="attachment-item">
                  <mat-icon [class]="'file-' + getFileIcon(att.type)">insert_drive_file</mat-icon>
                  <div class="attachment-info">
                    <span class="name">{{ att.name }}</span>
                    <span class="meta">{{ formatFileSize(att.size) }} · {{ att.type }}</span>
                  </div>
                  <mat-icon>open_in_new</mat-icon>
                </a>
              }
            </div>
          }
        </div>

        @if (auth.isAdmin() || auth.isFaculty() || (auth.currentUser()?.id === announcement()!.authorId)) {
          <mat-divider></mat-divider>
          <div class="admin-actions">
            <button mat-icon-button [matMenuTriggerFor]="adminMenu" aria-label="Admin actions">
              <mat-icon>more_vert</mat-icon>
            </button>
            <mat-menu #adminMenu="matMenu">
              <button mat-menu-item routerLink="/announcements/{{ announcement()!.id }}/edit">
                <mat-icon>edit</mat-icon><span>Edit</span>
              </button>
              <button mat-menu-item (click)="togglePin()" class="delete-action">
                <mat-icon>{{ announcement()!.isPinned ? 'push_pin_outlined' : 'push_pin' }}</mat-icon>
                <span>{{ announcement()!.isPinned ? 'Unpin' : 'Pin' }}</span>
              </button>
              <button mat-menu-item (click)="deleteAnnouncement()" class="delete-action">
                <mat-icon>delete</mat-icon><span>Delete</span>
              </button>
            </mat-menu>
          </div>
        }
      </article>
    } @else {
      <div class="not-found">
        <mat-icon>article</mat-icon>
        <h2>Announcement not found</h2>
        <p>The announcement you're looking for doesn't exist or has been removed.</p>
        <a mat-raised-button color="primary" routerLink="/announcements">Back to announcements</a>
      </div>
    }
  </div>
  `,
  styles: [`
  :host { display: block; font-family: var(--font-body); }
  .announcement-detail-page { max-width: 840px; margin: 0 auto; padding: 24px 24px 64px; color: var(--ink); }
  .loading-state { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 64px; gap: 16px; color: var(--mute); }
  .announcement-detail {
    background: var(--bg-card); border: 1px solid var(--line); border-left: 3px solid var(--line);
    border-radius: 12px; overflow: hidden;
  }
  .announcement-detail.pinned { border-left-color: #9E1B32; }
  .announcement-detail.emergency { border-left-color: var(--hot); }
  .announcement-header { padding: 32px; border-bottom: 1px solid var(--line); }
  .header-badges { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 20px; }
  .type-badge, .priority-badge, .pinned-badge {
    display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 4px;
    font-size: 13px; font-weight: 600; border: 1px solid var(--line); color: var(--mute);
  }
  .type-badge mat-icon, .pinned-badge mat-icon { font-size: 16px; width: 16px; height: 16px; }
  .type-badge.emergency, .priority-badge.hot { border-color: var(--hot); color: var(--hot); }
  .pinned-badge { background: #9E1B32; border-color: #9E1B32; color: #fff; }
  .announcement-header h1 {
    margin: 0 0 20px; font-family: var(--font-display); font-weight: 800; text-transform: uppercase;
    line-height: 0.9; font-size: clamp(40px, 6vw, 64px); color: var(--ink); overflow-wrap: anywhere;
  }
  .header-meta { display: flex; flex-wrap: wrap; gap: 8px 24px; font-size: 15px; color: var(--mute); }
  .header-meta > span { display: inline-flex; align-items: center; }
  .header-meta mat-icon { font-size: 20px; width: 20px; height: 20px; margin-right: 6px; }
  .expires { font-weight: 600; }
  .expires.soon { color: var(--hot); }
  .announcement-content { padding: 32px; }
  .content-body { font-size: 17px; color: var(--ink); line-height: 1.7; white-space: pre-wrap; margin-bottom: 32px; overflow-wrap: anywhere; }
  .announcement-content h3 { margin: 0 0 16px; font-size: 18px; font-weight: 600; color: var(--ink); }
  .attachment-list { display: flex; flex-direction: column; gap: 12px; }
  .attachment-item {
    display: flex; align-items: center; gap: 16px; padding: 16px; min-height: 32px;
    border: 1px solid var(--line); border-radius: 12px; text-decoration: none; color: var(--ink);
    transition: border-color 0.2s;
  }
  .attachment-item:hover { border-color: var(--hot); }
  .attachment-item mat-icon { flex-shrink: 0; color: var(--mute); }
  .attachment-item mat-icon:first-child { font-size: 28px; width: 28px; height: 28px; }
  .attachment-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
  .attachment-info .name { font-weight: 600; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .attachment-info .meta { font-size: 13px; color: var(--mute); }
  .admin-actions { padding: 12px 32px; display: flex; justify-content: flex-end; border-top: 1px solid var(--line); }
  .admin-actions button { color: var(--ink); }
  .delete-action { color: var(--hot); }
  .not-found {
    display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 64px 24px;
    text-align: center; color: var(--mute); background: var(--bg-card); border: 1px solid var(--line); border-radius: 12px;
  }
  .not-found mat-icon { font-size: 48px; width: 48px; height: 48px; margin-bottom: 12px; }
  .not-found h2 { margin: 0 0 8px; font-size: 24px; color: var(--ink); }
  .not-found p { margin: 0 0 24px; }
  :is(a, button):focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .attachment-item { transition: none; } }
  @media (max-width: 640px) {
    .announcement-detail-page { padding: 16px 16px 48px; }
    .announcement-header, .announcement-content { padding: 24px 16px; }
    .admin-actions { padding: 12px 16px; }
    .header-meta { flex-direction: column; gap: 8px; }
  }
  `],
})
export class AnnouncementDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  auth = inject(AuthService);
  announcementService = inject(AnnouncementService);
  private toast = inject(ToastService);

  announcement = signal<Announcement | null>(null);
  isLoading = signal(true);
  loadError = signal('');

  ngOnInit(): void {
    this.loadAnnouncement();
  }

  async loadAnnouncement(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    this.loadError.set('');
    if (!id) {
      this.isLoading.set(false);
      return;
    }
    this.isLoading.set(true);
    try {
      this.announcement.set(await this.announcementService.getAnnouncement(id));
    } catch (err) {
      this.loadError.set(apiErrorMessage(err, 'The server could not be reached. Please try again.'));
    } finally {
      this.isLoading.set(false);
    }
  }

  formatDate(date: Date): string {
    return new Date(date).toLocaleDateString('en-US', { 
      weekday: 'long', 
      month: 'long', 
      day: 'numeric',
      year: 'numeric'
    });
  }

  isExpiringSoon(expireAt: Date): boolean {
    const now = new Date();
    const expire = new Date(expireAt);
    const diff = expire.getTime() - now.getTime();
    return diff > 0 && diff < 7 * 24 * 60 * 60 * 1000;
  }

  getRoleLabel(role: string): string {
    const labels: Record<string, string> = {
      student: 'Student',
      club_admin: 'Club Admin',
      faculty: 'Faculty',
      admin: 'Administrator',
    };
    return labels[role] || role;
  }

  getAnnouncementIcon(type: AnnouncementType): string {
    const icons: Record<AnnouncementType, string> = {
      global: 'public',
      club: 'groups',
      event: 'event',
      academic: 'school',
      emergency: 'warning',
    };
    return icons[type] || 'article';
  }

  getFileIcon(mimeType: string): string {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';
    if (mimeType.includes('pdf')) return 'pdf';
    if (mimeType.includes('word') || mimeType.includes('document')) return 'doc';
    if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) return 'spreadsheet';
    return 'file';
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  async togglePin(): Promise<void> {
    const ann = this.announcement();
    if (!ann) return;
    try {
      const updated = await this.announcementService.updateAnnouncement(ann.id, { isPinned: !ann.isPinned });
      this.announcement.set(updated);
    } catch (err) {
      this.toast.error('Could not update announcement', apiErrorMessage(err));
    }
  }

  async deleteAnnouncement(): Promise<void> {
    const ann = this.announcement();
    if (!ann) return;
    if (confirm(`Delete "${ann.title}"?`)) {
      try {
        await this.announcementService.deleteAnnouncement(ann.id);
        this.router.navigate(['/announcements']);
      } catch (err) {
        this.toast.error('Could not delete announcement', apiErrorMessage(err));
      }
    }
  }

  protected AnnouncementService = AnnouncementService;
}