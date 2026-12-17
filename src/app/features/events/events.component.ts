import { Component, inject, signal, computed, OnInit, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Params } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { EventService } from '../../core/services/event.service';
import { apiErrorMessage } from '../../core/api/error-message';
import { Event } from '../../core/models';

@Component({
  selector: 'app-events',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatIconModule,
    FormsModule,
  ],
  template: `
  <div class="events-page">
    <div class="page-container">
      
      <!-- Top Header & Breadcrumb -->
      <div class="page-header-row">
        <div>
          <span class="sub-breadcrumb">CAMPUS LIFE & PROFESSIONAL ENGAGEMENT</span>
          <h1 class="page-title">University Events & Activities</h1>
          <p class="page-subtitle">
            Discover, RSVP, and participate in campus workshops, social gatherings, competitions, and symposiums curated across Episup faculties.
          </p>
        </div>
        <div class="header-btn-group">
          <button class="btn-ghost" (click)="clearFilters()">
            <mat-icon>refresh</mat-icon>
            <span>Clear Filters</span>
          </button>
          <button class="btn-primary" routerLink="/events/new">
            <mat-icon>add</mat-icon>
            <span>Create Event</span>
          </button>
        </div>
      </div>

      <div class="episup-card" role="alert" data-testid="events-load-error" *ngIf="loadError() as msg">
        <strong>Could not load events.</strong> {{ msg }}
        <button class="btn-ghost" (click)="load()">Try again</button>
      </div>

      <!-- Search & Filters Toolbar -->
      <div class="episup-card toolbar-card">
        <div class="search-box">
          <mat-icon class="search-icon">search</mat-icon>
          <input 
            type="text" 
            [(ngModel)]="searchQuery" 
            (input)="applyFilters()" 
            placeholder="Search by title, club, host, keyword..." 
            aria-label="Search events"
          />
          <kbd class="slash-kbd">/</kbd>
        </div>

        <div class="filter-dropdowns">
          <div class="select-wrap">
            <select [(ngModel)]="selectedCategory" (change)="applyFilters()" aria-label="Select Category">
              <option value="">All Categories</option>
              <option value="workshop">Workshops</option>
              <option value="career">Career</option>
              <option value="academic">Academic</option>
              <option value="cultural">Cultural</option>
              <option value="sports">Sports</option>
            </select>
            <mat-icon class="caret">unfold_more</mat-icon>
          </div>

          <div class="select-wrap">
            <select [(ngModel)]="selectedStatus" (change)="applyFilters()" aria-label="Select Status">
              <option value="">All Statuses</option>
              <option value="open">Open</option>
              <option value="few">Few Spots Left</option>
              <option value="waitlist">Waitlist</option>
              <option value="closed">Closed</option>
            </select>
            <mat-icon class="caret">unfold_more</mat-icon>
          </div>

          <div class="select-wrap">
            <select [(ngModel)]="selectedDateOrder" (change)="applyFilters()" aria-label="Date Sort">
              <option value="soonest">Date: Soonest</option>
              <option value="latest">Date: Latest</option>
            </select>
            <mat-icon class="caret">unfold_more</mat-icon>
          </div>

          <!-- View Toggle -->
          <div class="view-toggle">
            <button class="toggle-btn" [class.active]="viewMode === 'grid'" (click)="viewMode = 'grid'" aria-label="Grid View">
              <mat-icon>grid_view</mat-icon>
              <span>Grid</span>
            </button>
            <button class="toggle-btn" [class.active]="viewMode === 'list'" (click)="viewMode = 'list'" aria-label="List View">
              <mat-icon>view_list</mat-icon>
              <span>List</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Active Criteria Bar -->
      <div class="active-criteria-row">
        <div class="criteria-chips">
          <span class="criteria-label">ACTIVE CRITERIA:</span>
          <span class="criteria-chip">Term: {{ currentTerm }}</span>
          <span class="criteria-chip">Open &amp; Waitlist Allowed</span>
        </div>
        <div class="results-badge">
          Showing {{ filteredEvents().length }} Confirmed Events
        </div>
      </div>

      <!-- Events Grid (3 columns x 2 rows) -->
      <div class="events-grid" [class.list-layout]="viewMode === 'list'">
        <div class="episup-card event-card" *ngFor="let evt of pagedEvents()">
          
          <!-- Image Container with Overlays -->
          <div class="card-media">
            <img [src]="evt.coverImageUrl" [alt]="evt.title" />
            <span class="cat-badge" [ngClass]="evt.category">{{ evt.category | uppercase }}</span>
            
            <div class="status-badge" [ngClass]="getStatusClass(evt)">
              <span class="status-dot"></span>
              <span>{{ getStatusLabel(evt) }}</span>
            </div>

            <div class="host-badge-overlay">
              <span>Host: {{ evt.host || evt.clubName || 'ACM Student Chapter' }}</span>
            </div>
          </div>

          <!-- Card Content Body -->
          <div class="card-content">
            <div class="date-time-line">
              <mat-icon class="mini-icon">event</mat-icon>
              <span>{{ formatEventDate(evt.startDate) }} • {{ formatEventTime(evt.startDate, evt.endDate) }}</span>
            </div>

            <h3 class="event-title">
              <a [routerLink]="['/events', evt.id]">{{ evt.title }}</a>
            </h3>

            <p class="event-description">
              {{ evt.description }}
            </p>

            <div class="location-line">
              <mat-icon class="mini-icon">place</mat-icon>
              <span>{{ evt.location }}</span>
            </div>

            <!-- Tags -->
            <div class="event-tags-list">
              <span class="tag-pill" *ngFor="let tag of evt.tags">{{ tag }}</span>
            </div>

            <!-- Capacity Progress -->
            <div class="capacity-section">
              <div class="capacity-info">
                <span>Capacity</span>
                <span class="capacity-nums">{{ evt.currentRegistrations }}/{{ evt.maxCapacity }} registered</span>
              </div>
              <div class="episup-progress-track">
                <div class="episup-progress-fill" [style.width.%]="getCapacityPercent(evt)"></div>
              </div>
            </div>

            <!-- Button CTA based on status -->
            <div class="cta-wrapper">
              <button 
                *ngIf="getStatusType(evt) === 'open' || getStatusType(evt) === 'few'" 
                class="btn-primary w-full"
                [routerLink]="['/events', evt.id]"
              >
                <span>Register Now</span>
                <mat-icon>arrow_forward</mat-icon>
              </button>

              <button 
                *ngIf="getStatusType(evt) === 'waitlist'" 
                class="btn-waitlist w-full"
                [routerLink]="['/events', evt.id]"
              >
                <mat-icon>hourglass_top</mat-icon>
                <span>Join Waitlist</span>
              </button>

              <button 
                *ngIf="getStatusType(evt) === 'closed'" 
                class="btn-closed w-full" 
                disabled
              >
                <mat-icon>lock</mat-icon>
                <span>Registration Closed</span>
              </button>
            </div>
          </div>

        </div>
      </div>

      <!-- Pagination Footer -->
      <div class="pagination-bar">
        <div class="pagination-left">
          <span>Showing {{ pagedEvents().length }} of {{ filteredEvents().length }} events</span>
          <div class="per-page-select">
            <span>Per page:</span>
            <select [(ngModel)]="pageSize" (change)="applyFilters()" aria-label="Events per page">
              <option [ngValue]="12">12</option>
              <option [ngValue]="24">24</option>
            </select>
          </div>
        </div>

        <!-- Page buttons are derived from the real result count; they were
             previously hardcoded to 1-4 regardless of how many events existed. -->
        <div class="pagination-controls">
          <button class="page-btn nav-btn" aria-label="First page"
            [disabled]="currentPage() === 1" (click)="goToPage(1)">|&lt;</button>
          <button class="page-btn nav-btn" aria-label="Previous page"
            [disabled]="currentPage() === 1" (click)="goToPage(currentPage() - 1)">&lt;</button>
          <button
            *ngFor="let n of pageNumbers()"
            class="page-btn"
            [class.active]="n === currentPage()"
            [attr.aria-current]="n === currentPage() ? 'page' : null"
            (click)="goToPage(n)"
          >{{ n }}</button>
          <button class="page-btn nav-btn" aria-label="Next page"
            [disabled]="currentPage() === totalPages()" (click)="goToPage(currentPage() + 1)">&gt;</button>
          <button class="page-btn nav-btn" aria-label="Last page"
            [disabled]="currentPage() === totalPages()" (click)="goToPage(totalPages())">&gt;|</button>
        </div>
      </div>

    </div>
  </div>
  `,
  styles: [`
  .events-page {
    padding-bottom: 32px;
  }

  .page-header-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 24px;
    gap: 20px;

    @media (max-width: 800px) {
      flex-direction: column;
    }
  }

  .sub-breadcrumb {
    font-family: var(--font-mono);
    font-size: 0.725rem;
    font-weight: 700;
    color: var(--primary);
    letter-spacing: 0.05em;
    display: block;
    margin-bottom: 6px;
  }

  .page-title {
    font-size: 1.875rem;
    font-weight: 800;
    margin: 0 0 6px 0;
    letter-spacing: -0.02em;
  }

  .page-subtitle {
    font-size: 0.875rem;
    color: var(--neutral-600);
    max-width: 720px;
    margin: 0;
    line-height: 1.5;
  }

  .header-btn-group {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-shrink: 0;
  }

  /* Toolbar */
  .toolbar-card {
    padding: 12px 18px;
    margin-bottom: 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }

  .search-box {
    display: flex;
    align-items: center;
    gap: 8px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 8px 12px;
    flex: 1;
    min-width: 280px;

    .search-icon { font-size: 18px; color: #94a3b8; }

    input {
      border: none;
      background: transparent;
      outline: none;
      font-size: 0.875rem;
      color: var(--secondary);
      width: 100%;
    }

    .slash-kbd {
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      background: #e2e8f0;
      color: #64748b;
      padding: 1px 6px;
      border-radius: 4px;
    }
  }

  .filter-dropdowns {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .select-wrap {
    position: relative;
    display: flex;
    align-items: center;

    select {
      appearance: none;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 8px 30px 8px 12px;
      font-size: 0.8125rem;
      font-weight: 500;
      color: var(--secondary);
      outline: none;
      cursor: pointer;

      &:focus {
        border-color: var(--primary);
      }
    }

    .caret {
      position: absolute;
      right: 8px;
      pointer-events: none;
      font-size: 16px;
      color: #64748b;
    }
  }

  .view-toggle {
    display: flex;
    background: #f1f5f9;
    border-radius: 8px;
    padding: 2px;
  }

  .toggle-btn {
    border: none;
    background: transparent;
    padding: 6px 10px;
    border-radius: 6px;
    font-size: 0.775rem;
    font-weight: 600;
    color: #64748b;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 4px;

    mat-icon { font-size: 16px; width: 16px; height: 16px; }

    &.active {
      background: #ffffff;
      color: var(--primary);
      box-shadow: 0 1px 2px rgba(0,0,0,0.06);
    }
  }

  /* Criteria row */
  .active-criteria-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
    font-size: 0.75rem;
    flex-wrap: wrap;
    gap: 10px;
  }

  .criteria-chips {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .criteria-label {
    font-family: var(--font-mono);
    font-weight: 700;
    color: var(--neutral-500);
  }

  .criteria-chip {
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    color: #1d4ed8;
    font-family: var(--font-mono);
    padding: 2px 8px;
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    gap: 6px;

    .chip-remove {
      border: none;
      background: transparent;
      color: #1d4ed8;
      cursor: pointer;
      font-weight: bold;
      padding: 0;
    }
  }

  .results-badge {
    background: #e0f2fe;
    color: #0369a1;
    font-family: var(--font-mono);
    font-weight: 600;
    padding: 3px 10px;
    border-radius: 4px;
  }

  /* Grid */
  .events-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 20px;
    margin-bottom: 28px;

    @media (max-width: 1024px) {
      grid-template-columns: repeat(2, 1fr);
    }
    @media (max-width: 640px) {
      grid-template-columns: 1fr;
    }

    &.list-layout {
      grid-template-columns: 1fr;
      .event-card {
        flex-direction: row;
        .card-media { width: 300px; height: auto; }
      }
    }
  }

  .event-card {
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .card-media {
    position: relative;
    height: 175px;
    background: #0f172a;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .cat-badge {
      position: absolute;
      top: 10px;
      left: 10px;
      background: rgba(255, 255, 255, 0.95);
      font-family: var(--font-mono);
      font-size: 0.65rem;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 4px;
      letter-spacing: 0.04em;

      &.workshop { color: #9e1b32; }
      &.career { color: #b45309; }
      &.cultural { color: #7e22ce; }
      &.academic { color: #0284c7; }
      &.sports { color: #3730a3; }
    }

    .status-badge {
      position: absolute;
      top: 10px;
      right: 10px;
      background: rgba(15, 23, 42, 0.85);
      backdrop-filter: blur(4px);
      padding: 3px 9px;
      border-radius: 20px;
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 5px;

      .status-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
      }

      &.badge-open {
        color: #34d399;
        .status-dot { background-color: #10b981; }
      }
      &.badge-few {
        color: #fbbf24;
        .status-dot { background-color: #f59e0b; }
      }
      &.badge-waitlist {
        color: #93c5fd;
        .status-dot { background-color: #3b82f6; }
      }
      &.badge-closed {
        color: #f87171;
        .status-dot { background-color: #ef4444; }
      }
    }

    .host-badge-overlay {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      background: linear-gradient(to top, rgba(15, 23, 42, 0.9) 0%, transparent 100%);
      padding: 16px 12px 6px;
      color: rgba(255, 255, 255, 0.9);
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      font-weight: 500;
    }
  }

  .card-content {
    padding: 16px;
    display: flex;
    flex-direction: column;
    flex: 1;
  }

  .date-time-line {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.725rem;
    font-family: var(--font-mono);
    color: var(--neutral-500);
    margin-bottom: 6px;

    .mini-icon { font-size: 14px; width: 14px; height: 14px; color: #94a3b8; }
  }

  .event-title {
    font-size: 0.9375rem;
    font-weight: 700;
    margin: 0 0 6px 0;
    line-height: 1.35;

    a {
      color: var(--secondary);
      text-decoration: none;
      &:hover { color: var(--primary); }
    }
  }

  .event-description {
    font-size: 0.775rem;
    line-height: 1.45;
    color: var(--neutral-600);
    margin: 0 0 10px 0;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .location-line {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.75rem;
    color: var(--neutral-600);
    margin-bottom: 10px;

    .mini-icon { font-size: 14px; width: 14px; height: 14px; color: #94a3b8; }
  }

  .event-tags-list {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-bottom: 14px;
  }

  .tag-pill {
    background: #f1f5f9;
    color: #475569;
    font-family: var(--font-mono);
    font-size: 0.675rem;
    padding: 2px 7px;
    border-radius: 4px;
  }

  .capacity-section {
    margin-top: auto;
    margin-bottom: 14px;
  }

  .capacity-info {
    display: flex;
    justify-content: space-between;
    font-family: var(--font-mono);
    font-size: 0.7rem;
    color: var(--neutral-500);
    margin-bottom: 4px;

    .capacity-nums {
      font-weight: 600;
      color: var(--secondary);
    }
  }

  .cta-wrapper {
    .w-full {
      width: 100%;
    }
  }

  .btn-waitlist {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    background-color: #eff6ff;
    color: #1d4ed8;
    border: 1px solid #bfdbfe;
    font-family: var(--font-body);
    font-weight: 600;
    font-size: 0.875rem;
    padding: 9px 16px;
    border-radius: 8px;
    cursor: pointer;
    transition: background-color 0.15s ease;

    &:hover {
      background-color: #dbeafe;
    }
  }

  .btn-closed {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    background-color: #f1f5f9;
    color: #94a3b8;
    border: 1px solid #e2e8f0;
    font-family: var(--font-body);
    font-weight: 600;
    font-size: 0.875rem;
    padding: 9px 16px;
    border-radius: 8px;
    cursor: not-allowed;
  }

  /* Pagination Bar */
  .pagination-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-top: 1px solid #e2e8f0;
    padding-top: 20px;
    font-size: 0.8125rem;
    color: var(--neutral-600);
    flex-wrap: wrap;
    gap: 16px;
  }

  .pagination-left {
    display: flex;
    align-items: center;
    gap: 16px;
  }

  .per-page-select {
    display: flex;
    align-items: center;
    gap: 6px;

    select {
      border: 1px solid #e2e8f0;
      background: #ffffff;
      border-radius: 6px;
      padding: 3px 8px;
      font-size: 0.8rem;
    }
  }

  .pagination-controls {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .page-btn {
    border: 1px solid #e2e8f0;
    background: #ffffff;
    color: var(--secondary);
    min-width: 32px;
    height: 32px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-mono);
    font-size: 0.8rem;
    cursor: pointer;
    transition: all 0.15s ease;

    &:hover {
      background: #f8fafc;
      border-color: #cbd5e1;
    }

    &.active {
      background: var(--primary);
      border-color: var(--primary);
      color: #ffffff;
      font-weight: 700;
    }

    &.nav-btn {
      color: #64748b;
    }
  }
  `]
})
export class EventsComponent implements OnInit {
  private eventService = inject(EventService);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);

  events = signal<Event[]>([]);
  loadError = signal<string | null>(null);
  searchQuery = '';
  selectedCategory = '';
  selectedStatus = '';
  selectedDateOrder = 'soonest';
  viewMode: 'grid' | 'list' = 'grid';
  pageSize = 12;
  /** Signal so the paged slice recomputes when the page changes. */
  currentPage = signal(1);

  /** Derived from today's date so the chip does not go stale. */
  readonly currentTerm = (() => {
    const now = new Date();
    const month = now.getMonth();
    if (month <= 4) return `Spring ${now.getFullYear()}`;
    if (month <= 7) return `Summer ${now.getFullYear()}`;
    return `Fall ${now.getFullYear()}`;
  })();

  async ngOnInit() {
    this.route.queryParams
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params: Params) => {
        if (params['q']) {
          this.searchQuery = params['q'];
          this.applyFilters();
        }
      });

    await this.load();
  }

  async load(): Promise<void> {
    try {
      const res = await this.eventService.getEvents();
      this.events.set(res.data);
      this.loadError.set(null);
    } catch (err) {
      this.loadError.set(apiErrorMessage(err, 'The server could not be reached.'));
    }
    // The grid renders filteredEvents, so it must be seeded here; without
    // this the page loads events but always shows "0 Confirmed Events".
    this.applyFilters();
  }

  filteredEvents = signal<Event[]>([]);

  applyFilters(): void {
    let list = this.events();
    if (this.searchQuery.trim()) {
      const q = this.searchQuery.toLowerCase();
      list = list.filter(e => 
        e.title.toLowerCase().includes(q) || 
        e.description.toLowerCase().includes(q) ||
        e.tags.some(t => t.toLowerCase().includes(q))
      );
    }
    if (this.selectedCategory) {
      list = list.filter(e => e.category === this.selectedCategory);
    }
    if (this.selectedStatus) {
      list = list.filter(e => this.getStatusType(e) === this.selectedStatus);
    }

    // Honour the date dropdown; previously it triggered applyFilters() but
    // no sort was ever applied, so the control did nothing.
    const dir = this.selectedDateOrder === 'latest' ? -1 : 1;
    list = [...list].sort(
      (a, b) => (new Date(a.startDate).getTime() - new Date(b.startDate).getTime()) * dir
    );

    this.filteredEvents.set(list);

    // Keep the current page inside the new result range.
    this.currentPage.set(Math.min(this.currentPage(), this.totalPages()));
  }

  /** The slice actually rendered in the grid. */
  pagedEvents = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredEvents().slice(start, start + this.pageSize);
  });

  totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredEvents().length / this.pageSize));
  }

  pageNumbers(): number[] {
    return Array.from({ length: this.totalPages() }, (_, i) => i + 1);
  }

  goToPage(page: number): void {
    this.currentPage.set(Math.min(Math.max(1, page), this.totalPages()));
  }

  clearFilters(): void {
    this.searchQuery = '';
    this.selectedCategory = '';
    this.selectedStatus = '';
    this.selectedDateOrder = 'soonest';
    // Re-run the pipeline so the reset ordering is applied too.
    this.applyFilters();
  }

  getStatusType(evt: Event): 'open' | 'few' | 'waitlist' | 'closed' {
    if (evt.statusLabel === 'Few Spots Left') return 'few';
    if (evt.statusLabel === 'Waitlist') return 'waitlist';
    if (evt.statusLabel === 'Closed') return 'closed';
    return 'open';
  }

  getStatusLabel(evt: Event): string {
    if (evt.statusLabel) return evt.statusLabel;
    return 'Open';
  }

  getStatusClass(evt: Event): string {
    const type = this.getStatusType(evt);
    return `badge-${type}`;
  }

  getCapacityPercent(evt: Event): number {
    if (!evt.maxCapacity) return 100;
    return Math.min(100, Math.round((evt.currentRegistrations / evt.maxCapacity) * 100));
  }

  formatEventDate(date: Date | string): string {
    const d = new Date(date);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  formatEventTime(start: Date | string, end: Date | string): string {
    const s = new Date(start);
    const e = new Date(end);
    const sStr = s.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const eStr = e.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return `${sStr} - ${eStr}`;
  }
}
