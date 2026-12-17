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
      <article class="announcement-detail">
        <header class="announcement-header">
          <div class="header-badges">
            <span class="type-badge" [style.background-color]="AnnouncementService.getTypeColor(announcement()!.type)">
              <mat-icon>{{ getAnnouncementIcon(announcement()!.type) }}</mat-icon>
              {{ AnnouncementService.getTypeLabel(announcement()!.type) }}
            </span>
            <span class="priority-badge" [style.background-color]="AnnouncementService.getPriorityColor(announcement()!.priority)">
              {{ announcement()!.priority | uppercase }}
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
                <mat-icon>event_busy</mat-icon>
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
        <h2>Announcement Not Found</h2>
        <p>The announcement you're looking for doesn't exist or has been removed.</p>
        <a mat-raised-button color="primary" routerLink="/announcements">Back to Announcements</a>
      </div>
    }
  </div>
  `,
  styles: [`
  .announcement-detail-page {
    max-width: 800px;
    margin: 0 auto;
  }

  .loading-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 64px;
    gap: 16px;
    color: #6b7280;
  }

  .announcement-detail {
    background: white;
    border-radius: 16px;
    overflow: hidden;
    box-shadow: 0 2px 16px rgba(0,0,0,0.08);
  }

  .announcement-header {
    padding: 32px;
    background: #f9fafb;
    border-bottom: 1px solid #e5e7eb;
  }

  .header-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 16px;
  }

  .type-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 20px;
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: white;
  }

  .type-badge mat-icon {
    font-size: 18px;
    width: 18px;
    height: 18px;
  }

  .priority-badge {
    display: inline-block;
    padding: 6px 12px;
    border-radius: 20px;
    font-size: 0.6875rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: white;
  }

  .pinned-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 20px;
    font-size: 0.75rem;
    font-weight: 600;
    color: #f97316;
    background: #fffbeb;
    border: 1px solid #fde68a;
  }

  .pinned-badge mat-icon {
    font-size: 18px;
    width: 18px;
    height: 18px;
  }

  .announcement-header h1 {
    margin: 0 0 16px;
    font-size: 2rem;
    font-weight: 700;
    color: #1f2937;
    line-height: 1.3;
  }

  .header-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 24px;
    font-size: 0.9375rem;
    color: #6b7280;
  }

  .header-meta mat-icon {
    font-size: 20px;
    width: 20px;
    height: 20px;
    margin-right: 6px;
    vertical-align: middle;
  }

  .expires {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 10px;
    border-radius: 12px;
    font-weight: 500;
    color: #92400e;
    background: #fef3c7;
  }

  .expires mat-icon {
    font-size: 16px;
    width: 16px;
    height: 16px;
  }

  .expires.soon {
    color: #991b1b;
    background: #fee2e2;
  }

  .announcement-content {
    padding: 32px;
  }

  .content-body {
    font-size: 1.0625rem;
    color: #374151;
    line-height: 1.8;
    white-space: pre-wrap;
    margin-bottom: 32px;
  }

  .attachments h3 {
    margin: 0 0 16px;
    font-size: 1.125rem;
    font-weight: 600;
    color: #1f2937;
  }

  .attachment-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .attachment-item {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 16px;
    background: #f9fafb;
    border: 1px solid #e5e7eb;
    border-radius: 12px;
    text-decoration: none;
    color: inherit;
    transition: all 0.2s;
  }

  .attachment-item:hover {
    background: #f3f4f6;
    border-color: #d1d5db;
  }

  .attachment-item mat-icon {
    font-size: 28px;
    width: 28px;
    height: 28px;
    color: #BA342E;
    flex-shrink: 0;
  }

  .attachment-item .file-pdf { color: #ef4444; }
  .attachment-item .file-image { color: #8b5cf6; }
  .attachment-item .file-doc { color: #3b82f6; }
  .attachment-item .file-spreadsheet { color: #22c55e; }
  .attachment-item .file-video { color: #f97316; }
  .attachment-item .file-audio { color: #ec4899; }

  .attachment-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .attachment-info .name {
    font-weight: 500;
    color: #1f2937;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .attachment-info .meta {
    font-size: 0.8125rem;
    color: #9ca3af;
  }

  .attachment-item mat-icon:last-child {
    color: #9ca3af;
    font-size: 20px;
    width: 20px;
    height: 20px;
  }

  .admin-actions {
    padding: 16px 32px;
    display: flex;
    justify-content: flex-end;
  }

  .admin-actions button {
    color: #6b7280;
  }

  .admin-actions button:hover {
    background: #f3f4f6;
  }

  .delete-action { color: #ef4444; }

  .not-found {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 64px 32px;
    text-align: center;
    color: #9ca3af;
    background: white;
    border-radius: 16px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  }

  .not-found mat-icon {
    font-size: 64px;
    width: 64px;
    height: 64px;
    margin-bottom: 16px;
    opacity: 0.5;
  }

  .not-found h2 {
    margin: 0 0 8px;
    font-size: 1.5rem;
    color: #374151;
  }

  .not-found p {
    margin: 0 0 24px;
    font-size: 1rem;
  }

  @media (max-width: 640px) {
    .announcement-header, .announcement-content {
      padding: 24px 16px;
    }

    .announcement-header h1 {
      font-size: 1.5rem;
    }

    .header-meta {
      flex-direction: column;
      gap: 8px;
    }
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