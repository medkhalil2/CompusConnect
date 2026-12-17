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
      <div>
        <h1>Announcements</h1>
        <p class="subtitle">Stay informed with campus updates</p>
      </div>
      <div class="header-actions">
        <button mat-stroked-button (click)="clearFilters()">
          <mat-icon>filter_alt_off</mat-icon>
          Clear Filters
        </button>
        @if (auth.isAdmin() || auth.isFaculty() || auth.isClubAdmin()) {
          <button mat-raised-button color="primary" routerLink="/announcements/new">
            <mat-icon>add</mat-icon>
            Create Announcement
          </button>
        }
      </div>
    </header>

    <mat-card class="filters-card" appearance="outlined">
      <mat-card-content>
        <div class="filters-row">
          <mat-form-field appearance="outline" class="search-field">
            <mat-label>Search announcements</mat-label>
            <input matInput [formControl]="searchControl" placeholder="Search by title, content...">
            <mat-icon matSuffix>search</mat-icon>
          </mat-form-field>

          <mat-form-field appearance="outline" class="filter-field">
            <mat-label>Type</mat-label>
            <mat-select [formControl]="typeControl">
              <mat-option value="">All Types</mat-option>
              @for (type of types; track type) {
                <mat-option [value]="type">{{ AnnouncementService.getTypeLabel(type) }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline" class="filter-field">
            <mat-label>Pinned</mat-label>
            <mat-select [formControl]="pinnedControl">
              <mat-option value="">All</mat-option>
              <mat-option value="true">Pinned Only</mat-option>
              <mat-option value="false">Not Pinned</mat-option>
            </mat-select>
          </mat-form-field>
        </div>
      </mat-card-content>
    </mat-card>

    @if (isLoading()) {
      <div class="loading-state">
        <mat-spinner diameter="40"></mat-spinner>
        <p>Loading announcements...</p>
      </div>
    } @else if (loadError()) {
      <div class="empty-state" role="alert" data-testid="announcements-load-error">
        <h3>Could not load announcements</h3>
        <p>{{ loadError() }}</p>
        <button mat-raised-button color="primary" (click)="loadAnnouncements()">Try again</button>
      </div>
    } @else {
      <div class="announcements-list">
        <!-- Pinned Announcements -->
        @if (pinnedAnnouncements().length > 0) {
          <div class="pinned-section">
            <h2 class="section-title">
              <mat-icon>push_pin</mat-icon>
              Pinned Announcements
            </h2>
            <div class="announcements-grid">
              @for (ann of pinnedAnnouncements(); track ann.id) {
                <article class="announcement-card pinned" [routerLink]="['/announcements', ann.id]">
                  <div class="announcement-header">
                    <div class="announcement-type" [style.background-color]="AnnouncementService.getTypeColor(ann.type)">
                      <mat-icon>{{ getAnnouncementIcon(ann.type) }}</mat-icon>
                    </div>
                    <div class="announcement-badges">
                      <span class="badge pinned">Pinned</span>
                      <span class="badge priority" [style.background-color]="AnnouncementService.getPriorityColor(ann.priority)">
                        {{ ann.priority }}
                      </span>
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
                        <mat-icon>event_busy</mat-icon>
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
            <h2 class="section-title">All Announcements</h2>
          }
          <div class="announcements-grid">
            @for (ann of announcements(); track ann.id) {
              <article class="announcement-card" [routerLink]="['/announcements', ann.id]">
                <div class="announcement-header">
                  <div class="announcement-type" [style.background-color]="AnnouncementService.getTypeColor(ann.type)">
                    <mat-icon>{{ getAnnouncementIcon(ann.type) }}</mat-icon>
                  </div>
                  <div class="announcement-badges">
                    @if (ann.isPinned) {
                      <span class="badge pinned">Pinned</span>
                    }
                    <span class="badge priority" [style.background-color]="AnnouncementService.getPriorityColor(ann.priority)">
                      {{ ann.priority }}
                    </span>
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
                      <mat-icon>event_busy</mat-icon>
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
                <button mat-button color="primary" (click)="clearFilters()">Clear filters</button>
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
  .announcements-page {
    max-width: 1240px;
    margin: 0 auto;
    padding: 24px 24px 48px;
  }

  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 24px;
    margin-bottom: 24px;
    flex-wrap: wrap;
  }

  .page-header h1 {
    margin: 0 0 4px;
    font-size: 1.875rem;
    font-weight: 800;
    font-family: var(--font-headline);
    color: var(--secondary);
  }

  .subtitle {
    margin: 0;
    color: var(--neutral-600);
    font-size: 0.9375rem;
  }

  .header-actions {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
  }

  .filters-card {
    margin-bottom: 24px;
    border-radius: 12px;
    border: 1px solid var(--border-subtle);
  }

  .filters-row {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    align-items: flex-end;
  }

  .search-field {
    flex: 1;
    min-width: 280px;
    max-width: 480px;
  }

  .filter-field {
    min-width: 180px;
  }

  .section-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 1.125rem;
    font-weight: 700;
    color: var(--secondary);
    margin: 24px 0 16px;
    padding-bottom: 8px;
    border-bottom: 1px solid #e2e8f0;
  }

  .section-title mat-icon {
    color: var(--primary);
  }

  .announcements-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(380px, 1fr));
    gap: 16px;
  }

  .announcement-card {
    border-radius: 12px;
    overflow: hidden;
    background: white;
    box-shadow: 0 2px 8px rgba(0,0,0,0.06);
    transition: transform 0.2s, box-shadow 0.2s;
    cursor: pointer;
    text-decoration: none;
    color: inherit;
    display: flex;
    flex-direction: column;
    border-left: 4px solid transparent;
  }

  .announcement-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 24px rgba(0,0,0,0.1);
  }

  .announcement-card.pinned {
    border-left-color: #f97316;
    background: #fffbeb;
  }

  .announcement-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    padding: 16px 16px 0;
  }

  .announcement-type {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border-radius: 10px;
    color: white;
  }

  .announcement-type mat-icon {
    font-size: 20px;
    width: 20px;
    height: 20px;
  }

  .announcement-badges {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }

  .badge {
    display: inline-block;
    padding: 3px 8px;
    border-radius: 12px;
    font-size: 0.625rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: white;
  }

  .badge.pinned {
    background: #f97316;
  }

  .announcement-content {
    padding: 12px 16px 16px;
    flex: 1;
  }

  .announcement-content h3 {
    margin: 0 0 8px;
    font-size: 1rem;
    font-weight: 600;
    color: #1f2937;
    line-height: 1.4;
  }

  .excerpt {
    margin: 0;
    font-size: 0.875rem;
    color: #6b7280;
    line-height: 1.5;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .announcement-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 16px 16px;
    border-top: 1px solid #f3f4f6;
  }

  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    font-size: 0.75rem;
    color: #6b7280;
  }

  .meta mat-icon {
    font-size: 16px;
    width: 16px;
    height: 16px;
    margin-right: 4px;
    vertical-align: middle;
  }

  .expires {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.75rem;
    font-weight: 500;
    color: #92400e;
    background: #fef3c7;
    padding: 4px 10px;
    border-radius: 12px;
  }

  .expires mat-icon {
    font-size: 14px;
    width: 14px;
    height: 14px;
  }

  .expires.soon {
    color: #991b1b;
    background: #fee2e2;
  }

  .empty-state {
    grid-column: 1 / -1;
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

  .loading-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 64px;
    gap: 16px;
    color: #6b7280;
  }

  @media (max-width: 768px) {
    .announcements-grid {
      grid-template-columns: 1fr;
    }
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