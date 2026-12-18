import { Component, inject, signal, computed, OnInit, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Params } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { EventService } from '../../core/services/event.service';
import { apiErrorMessage } from '../../core/api/error-message';
import { Event, EventCategory } from '../../core/models';

/** How long typing must pause before the search goes to the server. */
const SEARCH_DEBOUNCE_MS = 300;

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
    <div class="wrap">

      <header class="top">
        <h1 class="disp">Upcoming<br><em>events</em></h1>
        <div class="top-side">
          <p class="lede">Workshops, talks, competitions and gatherings across Episup. Register to hold your place.</p>
          <div class="header-btn-group">
            <button type="button" class="btn-ghost" (click)="clearFilters()">
              <mat-icon>refresh</mat-icon>
              <span>Clear filters</span>
            </button>
            <button type="button" class="btn-primary" routerLink="/events/new">
              <mat-icon>add</mat-icon>
              <span>Create event</span>
            </button>
          </div>
        </div>
      </header>

      <div class="notice" role="alert" data-testid="events-load-error" *ngIf="loadError() as msg">
        <span><strong>Could not load events.</strong> {{ msg }}</span>
        <button type="button" class="btn-ghost" (click)="load()">Try again</button>
      </div>

      <div class="toolbar">
        <div class="search-box">
          <mat-icon class="search-icon">search</mat-icon>
          <input
            type="text"
            [(ngModel)]="searchQuery"
            (input)="onSearchInput()"
            placeholder="Search by title, club, host or keyword"
            aria-label="Search events"
          />
        </div>

        <div class="filter-dropdowns">
          <div class="select-wrap">
            <select [(ngModel)]="selectedCategory" (change)="applyFilters()" aria-label="Select Category">
              <option value="">All categories</option>
              <option value="workshop">Workshops</option>
              <option value="career">Career</option>
              <option value="academic">Academic</option>
              <option value="cultural">Cultural</option>
              <option value="sports">Sports</option>
            </select>
            <mat-icon class="caret">unfold_more</mat-icon>
          </div>

          <div class="select-wrap">
            <select [(ngModel)]="selectedDateOrder" (change)="applyFilters()" aria-label="Date Sort">
              <option value="soonest">Date: soonest</option>
              <option value="latest">Date: latest</option>
            </select>
            <mat-icon class="caret">unfold_more</mat-icon>
          </div>

          <div class="view-toggle" role="group" aria-label="Layout">
            <button type="button" class="toggle-btn" [class.active]="viewMode === 'grid'" (click)="viewMode = 'grid'" aria-label="Grid View" [attr.aria-pressed]="viewMode === 'grid'">
              <mat-icon>grid_view</mat-icon>
              <span>Grid</span>
            </button>
            <button type="button" class="toggle-btn" [class.active]="viewMode === 'list'" (click)="viewMode = 'list'" aria-label="List View" [attr.aria-pressed]="viewMode === 'list'">
              <mat-icon>view_list</mat-icon>
              <span>List</span>
            </button>
          </div>
        </div>
      </div>

      <div class="active-criteria-row">
        <div class="criteria-chips">
          <span class="criteria-chip">Upcoming</span>
          <span class="criteria-chip" *ngIf="activeSearch()">Search: {{ activeSearch() }}</span>
          <span class="criteria-chip" *ngIf="activeCategory()">Category: {{ activeCategory() }}</span>
        </div>
        <div class="results-badge" data-testid="events-total">
          {{ total() ?? '—' }} upcoming {{ total() === 1 ? 'event' : 'events' }}
        </div>
      </div>

      <p class="empty-note" *ngIf="total() === 0 && !loadError()">No upcoming events match these filters.</p>

      <div class="events-grid" [class.list-layout]="viewMode === 'list'">
        <article class="poster event-card" *ngFor="let evt of events()">
          <img class="bg" *ngIf="evt.coverImageUrl" [src]="evt.coverImageUrl" alt="" loading="lazy" (error)="$any($event.target).remove()" />

          <div class="chips">
            <span class="cat-badge">{{ evt.category }}</span>
            <span class="status-badge" [ngClass]="getStatusClass(evt)">{{ getStatusLabel(evt) }}</span>
          </div>

          <div class="in">
            <div class="d">{{ evt.startDate | date: 'dd' }}<span>{{ evt.startDate | date: 'MMM' | uppercase }}</span></div>

            <div class="what">
              <div class="date-time-line">{{ evt.startDate | date: 'EEE' }} · {{ formatEventTime(evt.startDate, evt.endDate) }}</div>
              <h3 class="event-title">
                <a [routerLink]="['/events', evt.id]">{{ evt.title }}</a>
              </h3>
              <div class="location-line">{{ evt.location }}</div>
              <div class="host-line"><span>Host: {{ evt.host || evt.clubName || evt.organizerName }}</span></div>
              <p class="event-description">{{ evt.description }}</p>
              <div class="event-tags-list" *ngIf="evt.tags?.length">
                <span class="tag-pill" *ngFor="let tag of evt.tags">{{ tag }}</span>
              </div>
            </div>

            <div class="tail">
              <div class="capacity-section">
                <span class="capacity-nums" *ngIf="evt.maxCapacity; else unlimited">{{ evt.currentRegistrations }}/{{ evt.maxCapacity }} registered</span>
                <ng-template #unlimited><span class="capacity-nums">{{ evt.currentRegistrations }} registered · no limit</span></ng-template>
                <div class="episup-progress-track" *ngIf="evt.maxCapacity">
                  <div class="episup-progress-fill" [style.width.%]="getCapacityPercent(evt)"></div>
                </div>
              </div>
              <span class="cta" [class.closed]="getStatusType(evt) === 'closed'">
                {{ getStatusType(evt) === 'closed' ? 'Registration closed' : getStatusType(evt) === 'waitlist' ? 'Join waitlist' : 'Register now' }}
              </span>
            </div>
          </div>
        </article>
      </div>

      <div class="pagination-bar">
        <div class="pagination-left">
          <span data-testid="events-range">Showing {{ events().length }} of {{ total() ?? '—' }} events</span>
          <div class="per-page-select">
            <label for="events-per-page">Per page</label>
            <select id="events-per-page" [(ngModel)]="pageSize" (change)="applyFilters()" aria-label="Events per page">
              <option [ngValue]="12">12</option>
              <option [ngValue]="24">24</option>
            </select>
          </div>
        </div>

        <!-- Page buttons are derived from the real result count. -->
        <div class="pagination-controls">
          <button type="button" class="page-btn nav-btn" aria-label="First page"
            [disabled]="currentPage() === 1" (click)="goToPage(1)">|&lt;</button>
          <button type="button" class="page-btn nav-btn" aria-label="Previous page"
            [disabled]="currentPage() === 1" (click)="goToPage(currentPage() - 1)">&lt;</button>
          <button
            type="button"
            *ngFor="let n of pageNumbers()"
            class="page-btn"
            [class.active]="n === currentPage()"
            [attr.aria-current]="n === currentPage() ? 'page' : null"
            (click)="goToPage(n)"
          >{{ n }}</button>
          <button type="button" class="page-btn nav-btn" aria-label="Next page"
            [disabled]="currentPage() === totalPages()" (click)="goToPage(currentPage() + 1)">&gt;</button>
          <button type="button" class="page-btn nav-btn" aria-label="Last page"
            [disabled]="currentPage() === totalPages()" (click)="goToPage(totalPages())">&gt;|</button>
        </div>
      </div>

    </div>
  </div>
  `,
  styles: [`
  :host { display: flex; flex: 1; flex-direction: column; }

  .events-page {
    flex: 1;
    background: var(--bg-page);
    color: var(--ink);
    font-family: var(--font-body);
    font-size: 15px;
    line-height: 1.45;
    padding-bottom: 64px;
  }
  .events-page a { color: inherit; text-decoration: none; }
  .events-page :is(a, button, select, input):focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }

  .wrap { max-width: 1440px; margin: 0 auto; padding: 24px 40px 0; }

  .disp { font-family: var(--font-display); font-weight: 800; text-transform: uppercase; line-height: 0.86; margin: 0; }
  .top { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; margin-bottom: 24px; }
  .top h1 { font-size: clamp(56px, 7vw, 88px); color: var(--ink); }
  .top h1 em { font-style: normal; color: var(--hot); }
  .top-side { display: flex; flex-direction: column; align-items: flex-end; gap: 16px; }
  .lede { color: var(--mute); text-align: right; max-width: 28em; margin: 0; }
  .header-btn-group { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; justify-content: flex-end; }
  .header-btn-group button { min-height: 36px; }

  .notice {
    display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap;
    background: var(--bg-card); border: 1px solid var(--line); border-left: 3px solid var(--hot);
    border-radius: 12px; padding: 12px 16px; margin-bottom: 16px;
  }

  .toolbar {
    display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
    background: var(--bg-card); border: 1px solid var(--line); border-radius: 12px; padding: 12px 16px; margin-bottom: 16px;
  }
  .search-box {
    display: flex; align-items: center; gap: 8px; flex: 1; min-width: 240px; min-height: 40px;
    background: var(--bg-page); border: 1px solid var(--line); border-radius: 8px; padding: 0 12px;
  }
  .search-box:focus-within { border-color: var(--hot); }
  .search-icon { font-size: 18px; width: 18px; height: 18px; color: var(--mute); flex: none; }
  .search-box input {
    border: 0; background: transparent; outline: none; font: inherit; font-size: 14px; color: var(--ink); width: 100%; min-height: 38px;
  }
  .search-box input::placeholder { color: var(--mute); opacity: 1; }

  .filter-dropdowns { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .select-wrap { position: relative; display: flex; align-items: center; }
  .select-wrap select {
    appearance: none; background: var(--bg-page); border: 1px solid var(--line); border-radius: 8px;
    padding: 0 32px 0 12px; min-height: 40px; font: inherit; font-size: 14px; font-weight: 500; color: var(--ink); cursor: pointer;
  }
  .select-wrap select:hover, .select-wrap select:focus { border-color: var(--hot); }
  .select-wrap option { background: var(--bg-card); color: var(--ink); }
  .select-wrap .caret { position: absolute; right: 8px; pointer-events: none; font-size: 16px; width: 16px; height: 16px; color: var(--mute); }

  .view-toggle { display: flex; border: 1px solid var(--line); border-radius: 8px; padding: 2px; background: var(--bg-page); }
  .toggle-btn {
    border: 0; background: transparent; padding: 0 12px; min-height: 34px; border-radius: 6px; font: inherit; font-size: 14px; font-weight: 600;
    color: var(--mute); cursor: pointer; display: flex; align-items: center; gap: 6px; transition: color 0.2s, background-color 0.2s;
  }
  .toggle-btn mat-icon { font-size: 16px; width: 16px; height: 16px; }
  .toggle-btn:hover { color: var(--ink); }
  .toggle-btn.active { background: var(--burgundy); color: #fff; }

  .active-criteria-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px; }
  .criteria-chips { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .criteria-chip {
    border: 1px solid var(--line); color: var(--ink); font-size: 13px; font-weight: 500; padding: 3px 10px; border-radius: 6px;
  }
  .results-badge { color: var(--mute); font-size: 14px; font-weight: 500; }
  .empty-note { color: var(--mute); margin: 0 0 16px; }

  /* Poster cards */
  .events-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 32px; }

  .poster {
    position: relative; border-radius: 12px; overflow: hidden; background: var(--bg-card); border: 1px solid var(--line);
    isolation: isolate; min-height: 440px; display: flex; flex-direction: column;
  }
  .poster .bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; transition: transform 0.4s ease; }
  .poster:hover .bg { transform: scale(1.03); }
  .poster::before {
    content: ''; position: absolute; inset: 0; z-index: -1;
    background: linear-gradient(180deg, rgba(18, 11, 13, 0.15) 10%, rgba(18, 11, 13, 0.92) 62%);
  }
  .chips { position: relative; z-index: 1; display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; padding: 16px 16px 0; }
  .cat-badge {
    background: rgba(18, 11, 13, 0.78); border-left: 3px solid var(--hot); border-radius: 2px;
    padding: 3px 8px; font-size: 12px; font-weight: 600; color: var(--ink); text-transform: capitalize;
  }
  .status-badge {
    background: rgba(18, 11, 13, 0.78); border: 1.5px solid currentColor; border-radius: 6px; padding: 3px 10px;
    font-size: 12px; font-weight: 600; color: var(--ink);
  }
  .status-badge.badge-few { color: #ffc46b; }
  .status-badge.badge-waitlist { color: #8fbcff; }
  .status-badge.badge-closed { color: var(--mute); }
  .status-badge.badge-open { color: #6fe0a0; }

  .in { position: relative; flex: 1; padding: 16px 20px 20px; display: flex; flex-direction: column; justify-content: flex-end; gap: 12px; }
  .d { font-family: var(--font-display); font-weight: 900; line-height: 0.8; letter-spacing: -0.01em; font-size: 96px; color: var(--ink); }
  .d span { font-size: 0.28em; letter-spacing: 0.02em; margin-left: 12px; }
  .what { display: flex; flex-direction: column; gap: 4px; }
  .date-time-line { font-size: 14px; font-weight: 600; color: var(--ink); }
  .event-title { margin: 0; font-size: 22px; font-weight: 600; line-height: 1.15; letter-spacing: -0.01em; }
  .event-title a { color: var(--ink); }
  .event-title a::after { content: ''; position: absolute; inset: 0; z-index: 1; }
  .poster:hover .event-title a { color: var(--hot); }
  .location-line, .host-line { font-size: 14px; color: rgba(246, 238, 236, 0.82); }
  .event-description {
    display: none; margin: 4px 0 0; font-size: 14px; color: rgba(246, 238, 236, 0.82);
    -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .event-tags-list { display: none; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .tag-pill { border: 1px solid var(--line); color: var(--ink); font-size: 12px; padding: 2px 8px; border-radius: 6px; background: rgba(18, 11, 13, 0.6); }

  .tail { display: flex; flex-direction: column; gap: 10px; }
  .capacity-section { display: flex; flex-direction: column; gap: 6px; }
  .capacity-nums { font-size: 14px; font-weight: 500; color: var(--ink); }
  .cta { font-size: 14px; font-weight: 600; color: var(--ink); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--hot); }
  .cta.closed { color: var(--mute); text-decoration: none; }

  /* List view: one wide poster per row */
  .events-grid.list-layout { grid-template-columns: 1fr; }
  .list-layout .poster::before { background: linear-gradient(180deg, rgba(18, 11, 13, 0.55), rgba(18, 11, 13, 0.92)); }
  .list-layout .poster { min-height: 210px; }
  .list-layout .in { flex-direction: row; align-items: flex-end; gap: 28px; }
  .list-layout .d { flex: none; min-width: 150px; }
  .list-layout .what { flex: 1; min-width: 0; }
  .list-layout .event-description { display: -webkit-box; }
  .list-layout .event-tags-list { display: flex; }
  .list-layout .tail { flex: none; width: 240px; }

  /* Pagination */
  .pagination-bar {
    display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--line);
    padding-top: 20px; font-size: 14px; color: var(--mute); flex-wrap: wrap; gap: 16px;
  }
  .pagination-left { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
  .per-page-select { display: flex; align-items: center; gap: 8px; }
  .per-page-select select {
    border: 1px solid var(--line); background: var(--bg-card); color: var(--ink); border-radius: 6px; min-height: 32px; padding: 0 8px; font: inherit; font-size: 14px;
  }
  .per-page-select option { background: var(--bg-card); color: var(--ink); }
  .pagination-controls { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .page-btn {
    border: 1px solid var(--line); background: var(--bg-card); color: var(--ink); min-width: 32px; min-height: 32px; border-radius: 6px;
    display: flex; align-items: center; justify-content: center; font: inherit; font-size: 14px; cursor: pointer;
    transition: color 0.2s, background-color 0.2s, border-color 0.2s;
  }
  .page-btn:hover:not(:disabled) { border-color: var(--hot); }
  .page-btn.active { background: var(--burgundy); border-color: var(--burgundy); color: #fff; font-weight: 600; }
  .page-btn:disabled { color: var(--mute); opacity: 0.6; cursor: not-allowed; }

  @media (prefers-reduced-motion: reduce) {
    .poster .bg { transition: none; }
    .poster:hover .bg { transform: none; }
  }

  @media (max-width: 1100px) {
    .events-grid { grid-template-columns: repeat(2, 1fr); }
    .list-layout .tail { width: 200px; }
  }

  @media (max-width: 800px) {
    .wrap { padding: 16px 20px 0; }
    .top { flex-direction: column; align-items: flex-start; }
    .top-side { align-items: flex-start; }
    .lede { text-align: left; }
    .header-btn-group { justify-content: flex-start; }
    .top h1 { font-size: 56px; }
  }

  @media (max-width: 680px) {
    .events-grid { grid-template-columns: 1fr; }
    .poster { min-height: 400px; }
    .list-layout .poster { min-height: 360px; }
    .list-layout .in { flex-direction: column; align-items: stretch; gap: 12px; }
    .list-layout .tail { width: auto; }
    .toolbar { padding: 12px; }
    .search-box { min-width: 0; flex-basis: 100%; }
    .toggle-btn span { display: none; }
  }
  `]
})
export class EventsComponent implements OnInit {
  private eventService = inject(EventService);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);

  /** The page the server served: search, category, order and paging all run there, over every event. */
  events = signal<Event[]>([]);
  loadError = signal<string | null>(null);
  searchQuery = '';
  selectedCategory: EventCategory | '' = '';
  selectedDateOrder: 'soonest' | 'latest' = 'soonest';
  viewMode: 'grid' | 'list' = 'grid';
  pageSize = 12;
  currentPage = signal(1);
  /** The server's count of every event matching the filters; `null` until the first answer. */
  total = signal<number | null>(null);
  totalPages = signal(1);
  /** The criteria of the page on screen, for the criteria chips. */
  activeSearch = signal('');
  activeCategory = signal('');

  readonly pageNumbers = computed(() => Array.from({ length: this.totalPages() }, (_, i) => i + 1));

  /** Each request's number; an answer to anything but the latest is dropped. */
  private requestSeq = 0;
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.searchTimer));
  }

  async ngOnInit(): Promise<void> {
    // The header's search arrives as ?q=. Its first value is part of the initial load; a later one reloads.
    let initial = true;
    this.route.queryParams
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params: Params) => {
        const q = params['q'];
        if (typeof q !== 'string' || q === this.searchQuery) return;
        this.searchQuery = q;
        if (!initial) void this.applyFilters();
      });
    initial = false;

    await this.load();
  }

  /**
   * One page of upcoming published events from the server. Past events are not listed: the list starts now.
   * The search is the server's full-text search over title, description and tags.
   */
  async load(): Promise<void> {
    const seq = ++this.requestSeq;
    const search = this.searchQuery.trim();
    try {
      const res = await this.eventService.getEvents({
        status: 'published',
        dateFrom: new Date(),
        search: search || undefined,
        category: this.selectedCategory || undefined,
        sortBy: 'startDate',
        sortOrder: this.selectedDateOrder === 'latest' ? 'desc' : 'asc',
        page: this.currentPage(),
        limit: this.pageSize,
      });
      if (seq !== this.requestSeq) return;
      this.events.set(res.data);
      this.total.set(res.total);
      this.totalPages.set(Math.max(1, res.totalPages));
      this.currentPage.set(res.page);
      this.activeSearch.set(search);
      this.activeCategory.set(this.selectedCategory ? EventService.getCategoryLabel(this.selectedCategory) : '');
      this.loadError.set(null);
    } catch (err) {
      if (seq !== this.requestSeq) return;
      this.loadError.set(apiErrorMessage(err, 'The server could not be reached.'));
    }
  }

  /** New criteria start again from the first page. */
  applyFilters(): Promise<void> {
    clearTimeout(this.searchTimer);
    this.currentPage.set(1);
    return this.load();
  }

  /** Typing searches once it pauses, not on every keystroke. */
  onSearchInput(): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.applyFilters(), SEARCH_DEBOUNCE_MS);
  }

  goToPage(page: number): Promise<void> {
    if (page < 1 || page > this.totalPages() || page === this.currentPage()) return Promise.resolve();
    this.currentPage.set(page);
    return this.load();
  }

  clearFilters(): void {
    this.searchQuery = '';
    this.selectedCategory = '';
    this.selectedDateOrder = 'soonest';
    void this.applyFilters();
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

  /** Only shown for a capped event; an unlimited one has no bar to fill. */
  getCapacityPercent(evt: Event): number {
    if (!evt.maxCapacity) return 0;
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
