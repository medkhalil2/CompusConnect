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
          <h1 class="page-title">University master <em>calendar &amp; schedules</em></h1>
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
            <div class="dow-col">Sun</div>
            <div class="dow-col">Mon</div>
            <div class="dow-col">Tue</div>
            <div class="dow-col">Wed</div>
            <div class="dow-col">Thu</div>
            <div class="dow-col">Fri</div>
            <div class="dow-col">Sat</div>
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
                  <span class="today-badge">{{ day.dayNum }} Today</span>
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
                <span class="inspector-sub">Selected day</span>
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
  :host { display: block; }
  .calendar-page { padding-bottom: 64px; color: var(--ink); }
  .calendar-page a { text-decoration: none; }
  .calendar-page :is(a, button, [role='button'], input):focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }

  .calendar-header-row { margin-bottom: 24px; }
  .page-title {
    font-family: var(--font-display); font-weight: 800; text-transform: uppercase; line-height: 0.86;
    font-size: clamp(48px, 7vw, 88px); margin: 0 0 16px; color: var(--ink);
  }
  .page-title em { font-style: normal; color: var(--hot); display: block; }
  .page-subtitle { font-size: 15px; color: var(--mute); max-width: 720px; margin: 0; }

  .episup-card { background: var(--bg-card); border: 1px solid var(--line); border-radius: 12px; box-shadow: none; }

  .calendar-toolbar {
    padding: 12px 16px; margin-bottom: 16px; display: flex; justify-content: space-between;
    align-items: center; gap: 16px; flex-wrap: wrap;
  }
  .month-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .btn-icon, .btn-today {
    background: transparent; border: 1px solid var(--line); border-radius: 8px; min-height: 36px; color: var(--ink);
    display: inline-flex; align-items: center; justify-content: center; cursor: pointer; font: inherit;
    transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
  }
  .btn-icon { width: 36px; }
  .btn-today { padding: 0 14px; font-size: 14px; font-weight: 600; }
  .btn-icon:hover, .btn-today:hover { border-color: var(--hot); color: var(--hot); }
  .current-month-label {
    font-family: var(--font-display); font-weight: 800; text-transform: uppercase; line-height: 1;
    font-size: 32px; margin: 0 0 0 12px; color: var(--ink);
  }
  .toolbar-actions { display: flex; align-items: center; gap: 10px; }
  .toolbar-actions .btn-primary { min-height: 36px; }

  .calendar-workspace-grid { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 24px; align-items: start; }
  .month-grid-card { padding: 16px; min-width: 0; }

  .days-of-week-row {
    display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); border-bottom: 1px solid var(--line);
    padding-bottom: 10px; text-align: center; font-size: 13px; font-weight: 600; color: var(--mute);
  }
  .calendar-days-matrix {
    display: grid; grid-template-columns: repeat(7, minmax(0, 1fr));
    border-left: 1px solid var(--line); border-top: 1px solid var(--line); margin-top: 0;
  }
  .calendar-cell {
    min-height: 104px; min-width: 0; border-right: 1px solid var(--line); border-bottom: 1px solid var(--line);
    padding: 8px; cursor: pointer; background: transparent; display: flex; flex-direction: column;
    transition: background-color 0.2s ease;
  }
  .calendar-cell:hover { background: rgba(246, 238, 236, 0.05); }
  .calendar-cell.not-current { background: rgba(0, 0, 0, 0.25); }
  .calendar-cell.not-current .day-number { color: #8f8281; }
  .calendar-cell.not-current .event-chip { opacity: 0.6; }
  .calendar-cell.is-today { background: rgba(158, 27, 50, 0.22); }
  .calendar-cell.is-selected { box-shadow: inset 0 0 0 2px var(--hot); }
  .cell-top { display: flex; align-items: center; margin-bottom: 6px; }
  .day-number { font-family: var(--font-display); font-size: 20px; font-weight: 800; line-height: 1; color: var(--ink); }
  .today-badge {
    background: var(--burgundy); color: #fff; font-size: 12px; font-weight: 600; line-height: 1;
    padding: 4px 6px; border-radius: 4px;
  }
  .cell-events-list { display: flex; flex-direction: column; gap: 4px; flex: 1; min-width: 0; }
  .event-chip {
    padding: 2px 6px; border-radius: 4px; font-size: 12px; line-height: 1.3; min-width: 0;
    display: flex; flex-direction: column; overflow: hidden;
    background: rgba(246, 238, 236, 0.08); color: var(--ink); border-left: 3px solid var(--mute);
  }
  .event-chip .chip-title, .event-chip .chip-time { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .event-chip .chip-time { color: var(--mute); }
  .event-chip.workshop { border-left-color: var(--hot); }
  .event-chip.academic { border-left-color: #6fb5ff; }
  .event-chip.club { border-left-color: #e0b04a; }
  .event-chip.sports { border-left-color: #5fd39a; }
  .event-chip.registered { background: rgba(255, 74, 99, 0.2); font-weight: 600; }

  .inspector-sidebar { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
  .inspector-card { padding: 20px; }
  .inspector-header {
    border-bottom: 1px solid var(--line); padding-bottom: 16px; margin-bottom: 16px;
    display: flex; justify-content: space-between; align-items: flex-start; gap: 12px;
  }
  .inspector-header .badge-tag, .insp-top .badge-tag { text-transform: none; letter-spacing: 0; font-size: 12px; white-space: nowrap; }
  .inspector-sub { font-size: 13px; font-weight: 600; color: var(--hot); display: block; margin-bottom: 4px; }
  .inspector-date {
    font-family: var(--font-display); font-weight: 800; text-transform: uppercase; line-height: 0.95;
    font-size: 28px; margin: 0; color: var(--ink);
  }
  .filter-registered-row { margin-bottom: 16px; }
  .custom-checkbox { display: flex; align-items: center; gap: 8px; font-size: 14px; color: var(--ink); cursor: pointer; min-height: 32px; }
  .custom-checkbox input { width: 18px; height: 18px; accent-color: var(--burgundy); }
  .inspector-events-list { display: flex; flex-direction: column; gap: 12px; }
  .insp-event-card { border: 1px solid var(--line); border-radius: 12px; padding: 14px; background: rgba(246, 238, 236, 0.03); }
  .insp-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px; }
  .insp-time { font-size: 13px; font-weight: 600; color: var(--hot); }
  .insp-title { font-size: 17px; font-weight: 600; margin: 0 0 2px; line-height: 1.25; }
  .insp-title a { color: var(--ink); }
  .insp-title a:hover { color: var(--hot); }
  .insp-type { font-size: 13px; color: var(--mute); margin-bottom: 6px; }
  .insp-desc { font-size: 14px; line-height: 1.45; color: var(--mute); margin: 0 0 10px; }
  .insp-footer { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .attendee-count { font-size: 13px; color: var(--mute); }
  .insp-footer .btn-sm { min-height: 32px; display: inline-flex; align-items: center; }
  .insp-footer a.btn-ghost, .text-crimson { color: var(--ink); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--hot); font-weight: 600; font-size: 14px; }
  .insp-footer a.btn-ghost:hover { color: var(--hot); }

  @media (prefers-reduced-motion: reduce) {
    .calendar-cell, .btn-icon, .btn-today { transition: none; }
  }

  @media (max-width: 1024px) {
    .calendar-workspace-grid { grid-template-columns: minmax(0, 1fr); }
  }
  @media (max-width: 700px) {
    .month-grid-card { padding: 8px; }
    .calendar-cell { min-height: 56px; padding: 4px; }
    .day-number { font-size: 16px; }
    .today-badge { font-size: 12px; padding: 2px 4px; }
    .event-chip { height: 6px; padding: 0; font-size: 0; border-left-width: 0; background: var(--mute); }
    .event-chip.workshop { background: var(--hot); }
    .event-chip.academic { background: #6fb5ff; }
    .event-chip.club { background: #e0b04a; }
    .event-chip.sports { background: #5fd39a; }
    .event-chip .chip-title, .event-chip .chip-time { display: none; }
    .current-month-label { font-size: 26px; margin-left: 4px; }
    .inspector-date { font-size: 24px; }
  }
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
