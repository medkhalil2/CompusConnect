import { Component, inject, OnInit, signal, computed, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { merge } from 'rxjs';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../core/services/auth.service';
import { AnnouncementService } from '../../core/services/announcement.service';
import { apiErrorMessage } from '../../core/api/error-message';
import { Announcement, AnnouncementType, AnnouncementFilters } from '../../core/models';

@Component({
  selector: 'app-announcements',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatMenuModule,
    MatDividerModule,
    MatProgressSpinnerModule,
    MatPaginatorModule,
    MatSelectModule,
    MatFormFieldModule,
    MatInputModule,
    MatTooltipModule,
  ],
  template: `
  <div class="announcements-page">
    <header class="page-header">
      <h1 class="disp">Campus<br><em>announcements</em></h1>
      <div class="header-actions">
        <p class="subtitle">Stay informed with campus updates</p>
        <div class="buttons">
          <button class="btn-outline" (click)="clearFilters()">Clear filters</button>
          @if (auth.isAdmin() || auth.isFaculty() || auth.isClubAdmin()) {
            <button class="btn-solid" routerLink="/announcements/new">Create announcement</button>
          }
        </div>
      </div>
    </header>

    <section class="filters-card" aria-label="Filters">
      <mat-form-field appearance="outline" class="search-field" subscriptSizing="dynamic">
        <mat-label>Search announcements</mat-label>
        <input matInput [formControl]="searchControl" placeholder="Search by title, content...">
        <mat-icon matSuffix>search</mat-icon>
      </mat-form-field>

      <mat-form-field appearance="outline" class="filter-field" subscriptSizing="dynamic">
        <mat-label>Type</mat-label>
        <mat-select [formControl]="typeControl">
          <mat-option value="">All types</mat-option>
          @for (type of types; track type) {
            <mat-option [value]="type">{{ AnnouncementService.getTypeLabel(type) }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field appearance="outline" class="filter-field" subscriptSizing="dynamic">
        <mat-label>Pinned</mat-label>
        <mat-select [formControl]="pinnedControl">
          <mat-option value="">All</mat-option>
          <mat-option value="true">Pinned only</mat-option>
          <mat-option value="false">Not pinned</mat-option>
        </mat-select>
      </mat-form-field>
    </section>

    @if (isLoading()) {
      <div class="loading-state">
        <mat-spinner diameter="40"></mat-spinner>
        <p>Loading announcements...</p>
      </div>
    } @else if (loadError()) {
      <div class="empty-state" role="alert" data-testid="announcements-load-error">
        <h3>Could not load announcements</h3>
        <p>{{ loadError() }}</p>
        <button class="btn-solid" (click)="loadAnnouncements()">Try again</button>
      </div>
    } @else {
      <div class="announcements-list">
        <!-- Pinned Announcements -->
        @if (pinnedAnnouncements().length > 0) {
          <div class="pinned-section">
            <h2 class="section-title">
              <mat-icon>push_pin</mat-icon>
              Pinned announcements
            </h2>
            <div class="announcements-grid">
              @for (ann of pinnedAnnouncements(); track ann.id) {
                <article class="announcement-card pinned" [class.emergency]="ann.type === 'emergency'" [routerLink]="['/announcements', ann.id]">
                  <div class="announcement-header">
                    <span class="type"><mat-icon>{{ getAnnouncementIcon(ann.type) }}</mat-icon>{{ AnnouncementService.getTypeLabel(ann.type) }}</span>
                    <div class="announcement-badges">
                      <span class="badge pinned">Pinned</span>
                      <span class="badge priority" [class.hot]="ann.priority === 'high' || ann.priority === 'urgent'">{{ ann.priority }}</span>
                    </div>
                  </div>
                  <div class="announcement-content">
                    <h3>{{ ann.title }}</h3>
                    <p class="excerpt">{{ ann.content | slice:0:150 }}...</p>
                  </div>
                  <div class="announcement-footer">
                    <div class="meta">
                      <span><mat-icon>schedule</mat-icon>{{ formatDate(ann.publishAt) }}</span>
                      <span><mat-icon>person</mat-icon>{{ ann.authorName }}</span>
                      @if (ann.clubName) {
                        <span><mat-icon>groups</mat-icon>{{ ann.clubName }}</span>
                      }
                    </div>
                    @if (ann.expireAt) {
                      <span class="expires" [class.soon]="isExpiringSoon(ann.expireAt)">
                        Expires {{ formatDate(ann.expireAt) }}
                      </span>
                    }
                  </div>
                </article>
              }
            </div>
          </div>
        }

        <!-- Regular Announcements -->
        <div class="regular-section">
          @if (pinnedAnnouncements().length > 0) {
            <h2 class="section-title">All announcements</h2>
          }
          <div class="announcements-grid">
            @for (ann of announcements(); track ann.id) {
              <article class="announcement-card" [class.pinned]="ann.isPinned" [class.emergency]="ann.type === 'emergency'" [routerLink]="['/announcements', ann.id]">
                <div class="announcement-header">
                  <span class="type"><mat-icon>{{ getAnnouncementIcon(ann.type) }}</mat-icon>{{ AnnouncementService.getTypeLabel(ann.type) }}</span>
                  <div class="announcement-badges">
                    @if (ann.isPinned) {
                      <span class="badge pinned">Pinned</span>
                    }
                    <span class="badge priority" [class.hot]="ann.priority === 'high' || ann.priority === 'urgent'">{{ ann.priority }}</span>
                  </div>
                </div>
                <div class="announcement-content">
                  <h3>{{ ann.title }}</h3>
                  <p class="excerpt">{{ ann.content | slice:0:150 }}...</p>
                </div>
                <div class="announcement-footer">
                  <div class="meta">
                    <span><mat-icon>schedule</mat-icon>{{ formatDate(ann.publishAt) }}</span>
                    <span><mat-icon>person</mat-icon>{{ ann.authorName }}</span>
                    @if (ann.clubName) {
                      <span><mat-icon>groups</mat-icon>{{ ann.clubName }}</span>
                    }
                  </div>
                  @if (ann.expireAt) {
                    <span class="expires" [class.soon]="isExpiringSoon(ann.expireAt)">
                      Expires {{ formatDate(ann.expireAt) }}
                    </span>
                  }
                </div>
              </article>
            } @empty {
              <div class="empty-state">
                <mat-icon>article</mat-icon>
                <h3>No announcements found</h3>
                <p>Try adjusting your filters or search terms</p>
                <button class="btn-outline" (click)="clearFilters()">Clear filters</button>
              </div>
            }
          </div>
        </div>

        @if (totalPages() > 1) {
          <mat-paginator 
            [length]="totalCount()"
            [pageSize]="pageSize()"
            [pageIndex]="currentPage() - 1"
            [pageSizeOptions]="[10, 20, 50]"
            (page)="onPageChange($event)"
            showFirstLastButtons
            aria-label="Select page">
          </mat-paginator>
        }
      </div>
    }
  </div>
  `,
  styles: [`
  :host { display: block; font-family: var(--font-body); }
  .announcements-page { max-width: 1240px; margin: 0 auto; padding: 24px 24px 64px; color: var(--ink); font-size: 15px; line-height: 1.45; }
  .disp { font-family: var(--font-display); font-weight: 800; text-transform: uppercase; line-height: 0.86; margin: 0; }
  .page-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; margin-bottom: 24px; flex-wrap: wrap; }
  .page-header h1 { font-size: clamp(48px, 7vw, 88px); color: var(--ink); }
  .page-header h1 em { font-style: normal; color: var(--hot); }
  .header-actions { display: flex; flex-direction: column; align-items: flex-end; gap: 16px; }
  .subtitle { margin: 0; color: var(--mute); }
  .buttons { display: flex; gap: 12px; flex-wrap: wrap; }
  .btn-outline, .btn-solid {
    min-height: 40px; padding: 0 18px; border-radius: 8px; font: inherit; font-weight: 600; cursor: pointer;
    transition: background-color 0.2s, color 0.2s;
  }
  .btn-outline { border: 1.5px solid var(--hot); background: transparent; color: var(--ink); }
  .btn-outline:hover { background: var(--hot); color: var(--bg-page); }
  .btn-solid { border: 0; background: #9E1B32; color: #fff; }
  .btn-solid:hover { background: #b3203a; }
  :is(button, .announcement-card):focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }

  .filters-card {
    display: flex; flex-wrap: wrap; gap: 16px; padding: 16px; margin-bottom: 24px;
    background: var(--bg-card); border: 1px solid var(--line); border-radius: 12px;
  }
  .search-field { flex: 1; min-width: 240px; max-width: 480px; }
  .filter-field { min-width: 180px; }

  .section-title {
    display: flex; align-items: center; gap: 8px; font-size: 18px; font-weight: 600; color: var(--ink);
    margin: 32px 0 16px; padding-bottom: 8px; border-bottom: 1px solid var(--line);
  }
  .section-title mat-icon { color: var(--mute); }
  .pinned-section .section-title { margin-top: 0; }

  .announcements-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr)); gap: 16px; }

  .announcement-card {
    display: flex; flex-direction: column; cursor: pointer; overflow: hidden;
    background: var(--bg-card); border: 1px solid var(--line); border-left: 3px solid var(--line); border-radius: 12px;
    transition: border-color 0.2s, transform 0.2s;
  }
  .announcement-card:hover { border-color: var(--hot); transform: translateY(-2px); }
  .announcement-card.pinned { border-left-color: #9E1B32; }
  .announcement-card.emergency { border-left-color: var(--hot); }

  .announcement-header { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 16px 16px 0; }
  .type { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: var(--mute); }
  .type mat-icon { font-size: 18px; width: 18px; height: 18px; }
  .emergency .type { color: var(--hot); }
  .announcement-badges { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
  .badge {
    display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600;
    text-transform: capitalize; border: 1px solid var(--line); color: var(--mute);
  }
  .badge.pinned { background: #9E1B32; border-color: #9E1B32; color: #fff; }
  .badge.priority.hot { border-color: var(--hot); color: var(--hot); }

  .announcement-content { padding: 12px 16px 16px; flex: 1; }
  .announcement-content h3 { margin: 0 0 8px; font-size: 18px; font-weight: 600; color: var(--ink); line-height: 1.25; }
  .excerpt {
    margin: 0; font-size: 14px; color: var(--mute); line-height: 1.5;
    display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
  }

  .announcement-footer {
    display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;
    padding: 12px 16px 16px; border-top: 1px solid var(--line);
  }
  .meta { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 13px; color: var(--mute); }
  .meta span { display: inline-flex; align-items: center; }
  .meta mat-icon { font-size: 16px; width: 16px; height: 16px; margin-right: 4px; }
  .expires { font-size: 13px; font-weight: 600; color: var(--mute); }
  .expires.soon { color: var(--hot); }

  .empty-state {
    grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; justify-content: center;
    padding: 64px 24px; text-align: center; color: var(--mute);
  }
  .empty-state mat-icon { font-size: 48px; width: 48px; height: 48px; margin-bottom: 12px; }
  .empty-state h3 { margin: 0 0 8px; font-size: 18px; color: var(--ink); }
  .empty-state p { margin: 0 0 24px; }
  .loading-state { display: flex; flex-direction: column; align-items: center; padding: 64px; gap: 16px; color: var(--mute); }
  mat-paginator { margin-top: 24px; background: transparent; }

  @media (prefers-reduced-motion: reduce) {
    .announcement-card, .btn-outline, .btn-solid { transition: none; }
    .announcement-card:hover { transform: none; }
  }
  @media (max-width: 1000px) {
    .header-actions { align-items: flex-start; }
  }
  @media (max-width: 640px) {
    .announcements-page { padding: 16px 16px 48px; }
    .filters-card > * { flex: 1 1 100%; max-width: none; }
  }
  `],
})
export class AnnouncementsComponent implements OnInit {
  auth = inject(AuthService);
  announcementService = inject(AnnouncementService);
  private destroyRef = inject(DestroyRef);

  searchControl = new FormControl('');
  typeControl = new FormControl<AnnouncementType | ''>('');
  pinnedControl = new FormControl<'true' | 'false' | ''>('');

  announcements = signal<Announcement[]>([]);
  totalCount = signal(0);
  totalPages = signal(0);
  currentPage = signal(1);
  pageSize = signal(10);
  isLoading = signal(false);
  loadError = signal<string | null>(null);

  types: AnnouncementType[] = ['global', 'club', 'event', 'academic', 'emergency'];

  pinnedAnnouncements = computed(() => 
    this.announcements().filter(a => a.isPinned)
  );

  ngOnInit(): void {
    this.loadAnnouncements();

    // These are plain RxJS subscriptions, not reactive reads. Wrapping them in
    // effect() threw NG0203 (effect() outside an injection context) and took
    // the whole page down to the global error handler.
    merge(
      this.searchControl.valueChanges,
      this.typeControl.valueChanges,
      this.pinnedControl.valueChanges
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        // Filter changes invalidate the current page.
        this.currentPage.set(1);
        this.loadAnnouncements();
      });
  }

  async loadAnnouncements(): Promise<void> {
    this.isLoading.set(true);
    try {
      const filters: AnnouncementFilters = {
        type: this.typeControl.value || undefined,
        isPinned: this.pinnedControl.value === 'true' ? true : this.pinnedControl.value === 'false' ? false : undefined,
        page: this.currentPage(),
        limit: this.pageSize(),
      };
      
      const response = await this.announcementService.getAnnouncements(filters);
      
      // Apply search filter client-side
      let filtered = response.data;
      if (this.searchControl.value) {
        const search = this.searchControl.value.toLowerCase();
        filtered = filtered.filter(a => 
          a.title.toLowerCase().includes(search) || 
          a.content.toLowerCase().includes(search)
        );
      }
      
      this.announcements.set(filtered);
      this.totalCount.set(response.total);
      this.totalPages.set(response.totalPages);
      this.loadError.set(null);
    } catch (err) {
      this.loadError.set(apiErrorMessage(err, 'The server could not be reached.'));
    } finally {
      this.isLoading.set(false);
    }
  }

  onPageChange(event: PageEvent): void {
    this.currentPage.set(event.pageIndex + 1);
    this.pageSize.set(event.pageSize);
    this.loadAnnouncements();
  }

  clearFilters(): void {
    this.searchControl.setValue('');
    this.typeControl.setValue('');
    this.pinnedControl.setValue('');
    this.currentPage.set(1);
    this.loadAnnouncements();
  }

  formatDate(date: Date): string {
    return new Date(date).toLocaleDateString('en-US', { 
      weekday: 'short', 
      month: 'short', 
      day: 'numeric',
      year: 'numeric'
    });
  }

  isExpiringSoon(expireAt: Date): boolean {
    const now = new Date();
    const expire = new Date(expireAt);
    const diff = expire.getTime() - now.getTime();
    return diff > 0 && diff < 7 * 24 * 60 * 60 * 1000; // Within 7 days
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

  protected AnnouncementService = AnnouncementService;
}