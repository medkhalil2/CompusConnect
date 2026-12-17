import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ToastService } from '../../core/services/toast.service';
import { EventService } from '../../core/services/event.service';
import { apiErrorMessage } from '../../core/api/error-message';
import { Event } from '../../core/models';

interface CalendarEventChip {
  id: string;
  title: string;
  start: Date;
  type: 'academic' | 'workshop' | 'club' | 'sports';
  registered: boolean;
}

interface CalendarDay {
  date: Date;
  dayNum: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  events: CalendarEventChip[];
}

/** Local-time calendar arithmetic: a day is the user's day, not UTC's. */
const startOfDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const startOfMonth = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), 1);
const endOfMonth = (d: Date): Date => new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
const addDays = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dayKey = (d: Date): string => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

const CHIP_TYPE: Record<Event['category'], CalendarEventChip['type']> = {
  academic: 'academic',
  career: 'academic',
  workshop: 'workshop',
  sports: 'sports',
  social: 'club',
  cultural: 'club',
  other: 'club',
};

@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatIconModule,
  ],
  template: `
  <div class="calendar-page">
    <div class="page-container">

      <div class="calendar-header-row">
        <div>
          <h1 class="page-title">University Master Calendar & Schedules</h1>
          <p class="page-subtitle">
            Campus events by month. The ones you have registered for are marked.
          </p>
        </div>
      </div>

      <div class="episup-card calendar-toolbar">
        <div class="month-controls">
          <button class="btn-icon" (click)="prevMonth()" aria-label="Previous month">
            <mat-icon>chevron_left</mat-icon>
          </button>
          <button class="btn-today" (click)="goToToday()">Today</button>
          <button class="btn-icon" (click)="nextMonth()" aria-label="Next month">
            <mat-icon>chevron_right</mat-icon>
          </button>

          <h2 class="current-month-label">{{ currentMonth() | date: 'MMMM yyyy' }}</h2>
        </div>

        <div class="toolbar-actions">
          <a class="btn-primary" routerLink="/events">
            <mat-icon>search</mat-icon>
            <span>Browse Events</span>
          </a>
        </div>
      </div>

      <div class="calendar-workspace-grid">

        <div class="episup-card month-grid-card">

          <div class="days-of-week-row">
            <div class="dow-col">SUN</div>
            <div class="dow-col">MON</div>
            <div class="dow-col">TUE</div>
            <div class="dow-col">WED</div>
            <div class="dow-col">THU</div>
            <div class="dow-col">FRI</div>
            <div class="dow-col">SAT</div>
          </div>

          <div class="calendar-days-matrix">
            @for (day of calendarDays(); track day.date.getTime()) {
            <div
              class="calendar-cell"
              [class.not-current]="!day.isCurrentMonth"
              [class.is-today]="day.isToday"
              [class.is-selected]="day.isSelected"
              (click)="selectDay(day)"
              (keydown.enter)="selectDay(day)"
              (keydown.space)="selectDay(day); $event.preventDefault()"
              role="button"
              tabindex="0"
              [attr.aria-pressed]="day.isSelected"
              [attr.aria-label]="(day.date | date: 'fullDate') + ', ' + day.events.length + ' events'"
            >
              <div class="cell-top">
                @if (day.isToday) {
                  <span class="today-badge">{{ day.dayNum }} TODAY</span>
                } @else {
                  <span class="day-number">{{ day.dayNum }}</span>
                }
              </div>

              <div class="cell-events-list">
                @for (evt of day.events; track evt.id) {
                <div class="event-chip" [ngClass]="evt.type" [class.registered]="evt.registered">
                  <span class="chip-title">{{ evt.title }}</span>
                  <span class="chip-time">{{ evt.start | date: 'h:mm a' }}</span>
                </div>
                }
              </div>
            </div>
            }
          </div>

        </div>

        <div class="inspector-sidebar">

          <div class="episup-card inspector-card">

            <div class="inspector-header">
              <div>
                <span class="inspector-sub">INSPECTOR VIEW</span>
                <h3 class="inspector-date">{{ selectedDate() | date: 'fullDate' }}</h3>
              </div>
              <span class="badge-tag badge-crimson">{{ selectedEvents().length }} {{ selectedEvents().length === 1 ? 'Event' : 'Events' }}</span>
            </div>

            <div class="filter-registered-row">
              <label class="custom-checkbox">
                <input type="checkbox" #registeredOnly [checked]="onlyRegistered()" (change)="onlyRegistered.set(registeredOnly.checked)" />
                <span>Show only registered</span>
              </label>
            </div>

            <div class="inspector-events-list">
              @for (e of selectedEvents(); track e.id) {
              <div class="insp-event-card">
                <div class="insp-top">
                  <span class="insp-time">{{ e.startDate | date: 'h:mm a' }} - {{ e.endDate | date: 'h:mm a' }}</span>
                  @if (isRegistered(e.id)) {
                    <span class="badge-tag badge-blue">● Registered</span>
                  }
                </div>
                <h4 class="insp-title">
                  <a [routerLink]="['/events', e.id]">{{ e.title }}</a>
                </h4>
                <div class="insp-type">{{ categoryLabel(e) }} • {{ e.isOnline ? 'Online' : e.location }}</div>
                <p class="insp-desc">{{ e.shortDescription || (e.description | slice: 0 : 140) }}</p>
                <div class="insp-footer">
                  <span class="attendee-count">{{ e.currentRegistrations }} registered</span>
                  @if (canRsvp(e)) {
                    <button class="btn-primary btn-sm" (click)="rsvp(e)" [disabled]="rsvping() === e.id">RSVP</button>
                  } @else {
                    <a [routerLink]="['/events', e.id]" class="btn-ghost btn-sm text-crimson">View Details</a>
                  }
                </div>
              </div>
              } @empty {
                <p class="insp-desc">{{ onlyRegistered() ? 'You have no registered events on this day.' : 'Nothing is scheduled for this day.' }}</p>
              }
            </div>

          </div>

        </div>

      </div>

    </div>
  </div>
  `,
  styles: [`
  .calendar-page {
    padding-bottom: 40px;
  }

  .calendar-header-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 20px;
    gap: 20px;

    @media (max-width: 900px) {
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
  }

  .page-subtitle {
    font-size: 0.875rem;
    color: var(--neutral-600);
    max-width: 720px;
    margin: 0;
  }

  .view-mode-tabs {
    display: flex;
    background: #f1f5f9;
    border-radius: 8px;
    padding: 3px;
    flex-shrink: 0;
  }

  .mode-tab {
    display: flex;
    align-items: center;
    gap: 6px;
    background: transparent;
    border: none;
    padding: 8px 14px;
    border-radius: 6px;
    font-size: 0.8125rem;
    font-weight: 600;
    color: #64748b;
    cursor: pointer;

    mat-icon { font-size: 18px; width: 18px; height: 18px; }

    &.active {
      background: #ffffff;
      color: var(--secondary);
      box-shadow: 0 1px 3px rgba(0,0,0,0.06);
    }
  }

  /* Calendar Toolbar */
  .calendar-toolbar {
    padding: 12px 20px;
    margin-bottom: 16px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
  }

  .month-controls {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .btn-icon {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    color: var(--secondary);

    &:hover { background: #e2e8f0; }
  }

  .btn-today {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 6px 12px;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    color: var(--secondary);

    &:hover { background: #e2e8f0; }
  }

  .current-month-label {
    font-size: 1.125rem;
    font-weight: 700;
    margin: 0 0 0 10px;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .week-pill {
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    font-weight: 600;
    background: #f1f5f9;
    color: #64748b;
    padding: 2px 8px;
    border-radius: 4px;
  }

  .toolbar-actions {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  /* Filter Pills Row */
  .filter-pills-row {
    margin-bottom: 20px;
  }

  .pills-scroll {
    display: flex;
    align-items: center;
    gap: 8px;
    overflow-x: auto;
    padding-bottom: 4px;
  }

  .filter-prefix {
    font-family: var(--font-mono);
    font-size: 0.725rem;
    font-weight: 700;
    color: var(--neutral-500);
    margin-right: 4px;
  }

  .filter-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 20px;
    padding: 5px 14px;
    font-size: 0.775rem;
    font-weight: 600;
    color: var(--neutral-700);
    cursor: pointer;
    white-space: nowrap;

    &.active {
      background: var(--secondary);
      border-color: var(--secondary);
      color: #ffffff;
    }
  }

  .dot-indicator {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    &.blue { background: #2563eb; }
    &.red { background: #e11d48; }
    &.dark-blue { background: #1e3a8a; }
    &.cyan { background: #06b6d4; }
    &.crimson { background: #9e1b32; }
  }

  /* Workspace Grid */
  .calendar-workspace-grid {
    display: grid;
    grid-template-columns: 1fr 380px;
    gap: 24px;
    align-items: start;

    @media (max-width: 1024px) {
      grid-template-columns: 1fr;
    }
  }

  /* Month Grid */
  .month-grid-card {
    padding: 20px;
  }

  .days-of-week-row {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    border-bottom: 1px solid #e2e8f0;
    padding-bottom: 10px;
    text-align: center;
    font-family: var(--font-mono);
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--neutral-500);
  }

  .calendar-days-matrix {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    border-left: 1px solid #f1f5f9;
    border-top: 1px solid #f1f5f9;
  }

  .calendar-cell {
    min-height: 100px;
    border-right: 1px solid #f1f5f9;
    border-bottom: 1px solid #f1f5f9;
    padding: 8px;
    cursor: pointer;
    background: #ffffff;
    display: flex;
    flex-direction: column;
    transition: background 0.15s ease;

    &:hover { background: #f8fafc; }

    &.not-current {
      background: #fafafa;
      .day-number { color: #cbd5e1; }
    }

    &.is-today {
      background: #fdf2f4;
    }

    &.is-selected {
      box-shadow: inset 0 0 0 2px var(--primary);
    }
  }

  .cell-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 6px;
  }

  .day-number {
    font-family: var(--font-mono);
    font-size: 0.775rem;
    font-weight: 600;
    color: var(--secondary);
  }

  .today-badge {
    background: var(--primary);
    color: #ffffff;
    font-family: var(--font-mono);
    font-size: 0.65rem;
    font-weight: 700;
    padding: 2px 6px;
    border-radius: 4px;
  }

  .priority-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background-color: #ef4444;
  }

  .cell-events-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex: 1;
  }

  .event-chip {
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 0.6875rem;
    line-height: 1.25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;

    &.workshop { background: #fdf2f4; color: #9e1b32; font-weight: 600; }
    &.academic { background: #e0f2fe; color: #0369a1; }
    &.club { background: #eff6ff; color: #1e3a8a; }
    &.deadline { background: #fee2e2; color: #991b1b; font-weight: 600; }
    &.sports { background: #e0e7ff; color: #3730a3; }
  }

  .calendar-footer-legend {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-top: 1px solid #e2e8f0;
    padding-top: 14px;
    margin-top: 14px;
    font-size: 0.75rem;
    color: var(--neutral-500);
    flex-wrap: wrap;
    gap: 12px;
  }

  .legend-dots {
    display: flex;
    align-items: center;
    gap: 16px;
  }

  .legend-item {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .tz-notice {
    display: flex;
    align-items: center;
    gap: 4px;
    font-family: var(--font-mono);
    font-size: 0.725rem;
    mat-icon { font-size: 15px; width: 15px; height: 15px; }
  }

  /* Right Inspector */
  .inspector-sidebar {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .inspector-card {
    padding: 24px;
  }

  .inspector-header {
    border-bottom: 1px solid #f1f5f9;
    padding-bottom: 16px;
    margin-bottom: 16px;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }

  .inspector-sub {
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    font-weight: 700;
    color: var(--primary);
    display: block;
    margin-bottom: 2px;
  }

  .inspector-date {
    font-size: 1.125rem;
    font-weight: 800;
    margin: 0 0 2px 0;
    color: var(--secondary);
  }

  .inspector-loc {
    font-size: 0.75rem;
    color: var(--neutral-500);
  }

  .filter-registered-row {
    margin-bottom: 16px;

    .custom-checkbox {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.8125rem;
      color: var(--neutral-600);
      cursor: pointer;
    }
  }

  .inspector-events-list {
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin-bottom: 20px;
  }

  .insp-event-card {
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 14px;
    background: #ffffff;
  }

  .insp-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 6px;
  }

  .insp-time {
    font-family: var(--font-mono);
    font-size: 0.725rem;
    font-weight: 700;
    color: var(--secondary);
  }

  .insp-title {
    font-size: 0.9375rem;
    font-weight: 700;
    margin: 0 0 2px 0;

    a {
      color: var(--secondary);
      text-decoration: none;
      &:hover { color: var(--primary); }
    }
  }

  .insp-type {
    font-size: 0.725rem;
    color: var(--neutral-500);
    margin-bottom: 6px;
  }

  .insp-desc {
    font-size: 0.75rem;
    line-height: 1.4;
    color: var(--neutral-600);
    margin: 0 0 10px 0;
  }

  .insp-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .attendee-count {
    font-family: var(--font-mono);
    font-size: 0.725rem;
    color: var(--neutral-500);
  }

  .export-day-row {
    border-top: 1px solid #f1f5f9;
    padding-top: 14px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.8rem;
    color: var(--neutral-500);
  }

  .export-icons {
    display: flex;
    gap: 6px;

    .icon-btn {
      border: 1px solid #e2e8f0;
      background: #f8fafc;
      width: 32px;
      height: 32px;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #64748b;
      cursor: pointer;

      mat-icon { font-size: 16px; width: 16px; height: 16px; }

      &:hover { background: #e2e8f0; color: var(--secondary); }
    }
  }

  /* Highlight Card */
  .highlight-card {
    padding: 16px;
    background: #ffffff;
  }

  .hl-top {
    display: flex;
    justify-content: space-between;
    margin-bottom: 8px;
    font-family: var(--font-mono);
    font-size: 0.6875rem;
  }

  .hl-tag { color: var(--neutral-500); font-weight: 700; }
  .hl-date { color: var(--primary); font-weight: 700; }

  .hl-body {
    display: flex;
    gap: 12px;
    align-items: center;

    .hl-thumb {
      width: 60px;
      height: 60px;
      border-radius: 8px;
      object-fit: cover;
    }

    .hl-title {
      font-size: 0.875rem;
      color: var(--secondary);
      display: block;
    }
    .hl-sub {
      font-size: 0.75rem;
      color: var(--neutral-500);
      margin: 2px 0 4px 0;
    }
    .hl-link {
      font-size: 0.75rem;
      color: var(--primary);
      font-weight: 600;
      text-decoration: none;
    }
  }

  .text-crimson { color: var(--primary) !important; }

  .event-chip.registered { box-shadow: inset 3px 0 0 var(--primary); }
  `]
})

export class CalendarComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly toast = inject(ToastService);

  private readonly today = startOfDay(new Date());

  readonly currentMonth = signal(startOfMonth(this.today));
  readonly selectedDate = signal(this.today);
  readonly onlyRegistered = signal(false);
  /** The event an RSVP is in flight for. */
  readonly rsvping = signal<string | null>(null);

  /** Published events, and anything the user registered for, in start order, grouped by local day. */
  private readonly byDay = computed(() => {
    const groups = new Map<string, Event[]>();
    const shown = this.eventService
      .events()
      .filter(e => (e.status === 'published' || this.isRegistered(e.id)) && (!this.onlyRegistered() || this.isRegistered(e.id)))
      .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
    for (const e of shown) {
      const key = dayKey(e.startDate);
      groups.set(key, [...(groups.get(key) ?? []), e]);
    }
    return groups;
  });

  /** Whole weeks, Sunday first, from the week holding the 1st to the week holding the last day. */
  readonly calendarDays = computed<CalendarDay[]>(() => {
    const month = this.currentMonth();
    const first = startOfMonth(month);
    const weeks = Math.ceil((first.getDay() + endOfMonth(month).getDate()) / 7);
    const gridStart = addDays(first, -first.getDay());
    const selected = dayKey(this.selectedDate());
    const groups = this.byDay();
    return Array.from({ length: weeks * 7 }, (_, i) => {
      const date = addDays(gridStart, i);
      return {
        date,
        dayNum: date.getDate(),
        isCurrentMonth: date.getMonth() === month.getMonth(),
        isToday: dayKey(date) === dayKey(this.today),
        isSelected: dayKey(date) === selected,
        events: (groups.get(dayKey(date)) ?? []).map(e => ({
          id: e.id,
          title: e.title,
          start: e.startDate,
          type: CHIP_TYPE[e.category],
          registered: this.isRegistered(e.id),
        })),
      };
    });
  });

  readonly selectedEvents = computed(() => this.byDay().get(dayKey(this.selectedDate())) ?? []);

  ngOnInit(): void {
    void this.loadRegistrations();
    void this.loadMonth();
  }

  isRegistered(eventId: string): boolean {
    return this.eventService.isRegistered(eventId);
  }

  /** Whether to offer an RSVP. The server still decides capacity and the waitlist. */
  canRsvp(event: Event): boolean {
    return event.status === 'published' && event.endDate.getTime() > Date.now() && !this.isRegistered(event.id);
  }

  categoryLabel(event: Event): string {
    return EventService.getCategoryLabel(event.category);
  }

  private async loadRegistrations(): Promise<void> {
    try {
      await this.eventService.loadMyRegistrations();
    } catch (err) {
      this.toast.error('Could not load your registrations', apiErrorMessage(err, 'Your registered events may be missing.'));
    }
  }

  /** Reads every page of the visible grid's date range, so a busy month is not silently cut off. */
  private async loadMonth(): Promise<void> {
    const days = this.calendarDays();
    const dateFrom = days[0]!.date;
    const last = days[days.length - 1]!.date;
    const dateTo = new Date(last.getFullYear(), last.getMonth(), last.getDate(), 23, 59, 59, 999);
    try {
      for (let page = 1, pages = 1; page <= pages; page++) {
        pages = (await this.eventService.getEvents({ dateFrom, dateTo, page, limit: 100, sortBy: 'startDate' })).totalPages;
      }
    } catch (err) {
      this.toast.error('Could not load events', apiErrorMessage(err, 'This month may be incomplete.'));
    }
  }

  private showMonth(month: Date, selected: Date): void {
    this.currentMonth.set(month);
    this.selectedDate.set(selected);
    void this.loadMonth();
  }

  prevMonth(): void {
    const m = this.currentMonth();
    const prev = new Date(m.getFullYear(), m.getMonth() - 1, 1);
    this.showMonth(prev, prev);
  }

  nextMonth(): void {
    const m = this.currentMonth();
    const next = new Date(m.getFullYear(), m.getMonth() + 1, 1);
    this.showMonth(next, next);
  }

  goToToday(): void {
    this.showMonth(startOfMonth(this.today), this.today);
  }

  selectDay(day: CalendarDay): void {
    if (day.isCurrentMonth) {
      this.selectedDate.set(day.date);
    } else {
      this.showMonth(startOfMonth(day.date), day.date);
    }
  }

  async rsvp(event: Event): Promise<void> {
    if (this.rsvping()) return;
    this.rsvping.set(event.id);
    try {
      const registration = await this.eventService.registerForEvent(event.id);
      if (registration.status === 'waitlisted') {
        this.toast.info('Added to the waitlist', `${event.title} is full. You will be notified if a seat opens.`);
      } else {
        this.toast.success('RSVP confirmed', `You are registered for ${event.title}.`);
      }
    } catch (err) {
      this.toast.error('Could not RSVP', apiErrorMessage(err));
    } finally {
      this.rsvping.set(null);
    }
  }
}
