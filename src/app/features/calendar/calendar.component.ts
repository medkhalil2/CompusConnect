import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../core/services/toast.service';

interface CalendarEventChip {
  title: string;
  time?: string;
  type: 'academic' | 'workshop' | 'club' | 'deadline' | 'sports';
}

interface CalendarDay {
  dayNum: number;
  isCurrentMonth: boolean;
  isToday?: boolean;
  isSelected?: boolean;
  events: CalendarEventChip[];
}

@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatIconModule,
    FormsModule,
  ],
  template: `
  <div class="calendar-page">
    <div class="page-container">
      
      <!-- Top Header & View Tabs -->
      <div class="calendar-header-row">
        <div>
          <span class="sub-breadcrumb">AY 2025-2026 • Fall Semester Quarter II</span>
          <h1 class="page-title">University Master Calendar & Schedules</h1>
          <p class="page-subtitle">
            Centralized schedule of lectures, club meetings, exam periods, workshops, and campus activities for Episup University.
          </p>
        </div>
        
        <div class="view-mode-tabs">
          <button class="mode-tab active">
            <mat-icon>calendar_view_month</mat-icon>
            <span>Month Grid View</span>
          </button>
          <button class="mode-tab">
            <mat-icon>view_agenda</mat-icon>
            <span>Upcoming Agenda</span>
          </button>
          <button class="mode-tab">
            <mat-icon>groups</mat-icon>
            <span>My Clubs Schedule</span>
          </button>
        </div>
      </div>

      <!-- Controls & Filters Toolbar -->
      <div class="episup-card calendar-toolbar">
        <div class="month-controls">
          <button class="btn-icon" (click)="prevMonth()" aria-label="Previous month">
            <mat-icon>chevron_left</mat-icon>
          </button>
          <button class="btn-today" (click)="goToToday()">Today</button>
          <button class="btn-icon" (click)="nextMonth()" aria-label="Next month">
            <mat-icon>chevron_right</mat-icon>
          </button>

          <h2 class="current-month-label">
            October 2025
            <span class="week-pill">Week 7</span>
          </h2>
        </div>

        <div class="toolbar-actions">
          <button class="btn-ghost" (click)="subscribeFeed()">
            <mat-icon>rss_feed</mat-icon>
            <span>Subscribe / iCal Feed</span>
          </button>
          <button class="btn-primary" (click)="addSchedule()">
            <mat-icon>add</mat-icon>
            <span>+ Add to My Schedule</span>
          </button>
        </div>
      </div>

      <!-- Filter Pills Row with Colored Dots -->
      <div class="filter-pills-row">
        <div class="pills-scroll">
          <span class="filter-prefix">FILTER BY:</span>
          
          <button class="filter-pill active">
            All Types (38)
          </button>

          <button class="filter-pill">
            <span class="dot-indicator blue"></span>
            <span>Academic</span>
          </button>

          <button class="filter-pill">
            <span class="dot-indicator red"></span>
            <span>Workshops</span>
          </button>

          <button class="filter-pill">
            <span class="dot-indicator dark-blue"></span>
            <span>Club Meetings</span>
          </button>

          <button class="filter-pill">
            <span class="dot-indicator cyan"></span>
            <span>Sports & Social</span>
          </button>

          <button class="filter-pill">
            <span class="dot-indicator crimson"></span>
            <span>Deadlines</span>
          </button>
        </div>
      </div>

      <!-- Calendar Layout (Month Grid on left + Day Inspector on right) -->
      <div class="calendar-workspace-grid">
        
        <!-- Left: Month Grid (65%) -->
        <div class="episup-card month-grid-card">
          
          <!-- Days of Week Header -->
          <div class="days-of-week-row">
            <div class="dow-col">SUN</div>
            <div class="dow-col">MON</div>
            <div class="dow-col">TUE</div>
            <div class="dow-col">WED</div>
            <div class="dow-col">THU</div>
            <div class="dow-col">FRI</div>
            <div class="dow-col">SAT</div>
          </div>

          <!-- Calendar Days Matrix -->
          <div class="calendar-days-matrix">
            <div
              class="calendar-cell"
              *ngFor="let day of calendarDays"
              [class.not-current]="!day.isCurrentMonth"
              [class.is-today]="day.isToday"
              [class.is-selected]="day.isSelected"
              (click)="selectDay(day)"
              (keydown.enter)="selectDay(day)"
              (keydown.space)="selectDay(day); $event.preventDefault()"
              role="button"
              tabindex="0"
              [attr.aria-pressed]="day.isSelected"
            >
              <div class="cell-top">
                <span class="day-number" *ngIf="!day.isToday">{{ day.dayNum }}</span>
                <span class="today-badge" *ngIf="day.isToday">15 TODAY</span>
                <span class="priority-dot" *ngIf="day.dayNum === 25 || day.dayNum === 9 || day.dayNum === 18"></span>
              </div>

              <!-- Event Chips inside cell -->
              <div class="cell-events-list">
                <div 
                  class="event-chip" 
                  *ngFor="let evt of day.events"
                  [ngClass]="evt.type"
                >
                  <span class="chip-title">{{ evt.title }}</span>
                  <span class="chip-time" *ngIf="evt.time">{{ evt.time }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Calendar Footer Legend -->
          <div class="calendar-footer-legend">
            <div class="legend-dots">
              <span class="legend-item"><span class="dot-indicator red"></span> Workshops</span>
              <span class="legend-item"><span class="dot-indicator blue"></span> Academic</span>
              <span class="legend-item"><span class="dot-indicator dark-blue"></span> Clubs</span>
              <span class="legend-item"><span class="dot-indicator crimson"></span> Deadlines</span>
            </div>
            <div class="tz-notice">
              <mat-icon>schedule</mat-icon>
              <span>All times EDT (UTC-4)</span>
            </div>
          </div>

        </div>

        <!-- Right: Inspector View (35%) -->
        <div class="inspector-sidebar">
          
          <div class="episup-card inspector-card">
            
            <div class="inspector-header">
              <div>
                <span class="inspector-sub">INSPECTOR VIEW</span>
                <h3 class="inspector-date">Wednesday, October 15, 2025</h3>
                <span class="inspector-loc">Episup Main Campus • Turing Quadrangle Hub</span>
              </div>
              <span class="badge-tag badge-crimson">3 Events Scheduled</span>
            </div>

            <div class="filter-registered-row">
              <label class="custom-checkbox">
                <input type="checkbox" [(ngModel)]="onlyRegistered" />
                <span>Show only registered</span>
              </label>
            </div>

            <!-- Inspector Event List -->
            <div class="inspector-events-list">
              
              <!-- Event 1 -->
              <div class="insp-event-card">
                <div class="insp-top">
                  <span class="insp-time">10:00 AM - 4:00 PM</span>
                  <span class="badge-tag badge-blue">● Registered</span>
                </div>
                <h4 class="insp-title">
                  <a routerLink="/events/evt-hackforge">Episup Annual HackForge</a>
                </h4>
                <div class="insp-type">Workshop • Turing Hall 402B</div>
                <p class="insp-desc">
                  Join 300+ builders, engineers, and designers for 24 hours of cutting-edge algorithmic prototyping...
                </p>
                <div class="insp-footer">
                  <span class="attendee-count">PS MC +42</span>
                  <a routerLink="/events/evt-hackforge" class="btn-ghost btn-sm text-crimson">View Details</a>
                </div>
              </div>

              <!-- Event 2 -->
              <div class="insp-event-card">
                <div class="insp-top">
                  <span class="insp-time">04:30 PM - 05:30 PM</span>
                  <span class="badge-tag badge-neutral">Drop-in</span>
                </div>
                <h4 class="insp-title">Peer Tutoring Open Clinic</h4>
                <div class="insp-type">Academic • Library Learning Hub</div>
                <p class="insp-desc">
                  Upper-division mentors available for Advanced Linear Algebra, Discrete Math, and Systems...
                </p>
                <div class="insp-footer">
                  <button class="btn-ghost btn-sm" (click)="addSchedule()">Add to Calendar</button>
                </div>
              </div>

              <!-- Event 3 -->
              <div class="insp-event-card">
                <div class="insp-top">
                  <span class="insp-time">06:00 PM - 07:30 PM</span>
                  <span class="badge-tag badge-neutral">All Welcome</span>
                </div>
                <h4 class="insp-title">AI Society General Body Meeting</h4>
                <div class="insp-type">Club • Turing 304</div>
                <p class="insp-desc">
                  Quarterly executive board elections, sub-team project reviews, and project demonstration...
                </p>
                <div class="insp-footer">
                  <button class="btn-primary btn-sm" (click)="rsvpEvent()">RSVP</button>
                </div>
              </div>

            </div>

            <!-- Export Day -->
            <div class="export-day-row">
              <span class="export-label">Export Day:</span>
              <div class="export-icons">
                <button class="icon-btn" aria-label="Calendar sync"><mat-icon>calendar_month</mat-icon></button>
                <button class="icon-btn" aria-label="Share day"><mat-icon>share</mat-icon></button>
                <button class="icon-btn" aria-label="Print schedule"><mat-icon>print</mat-icon></button>
              </div>
            </div>

          </div>

          <!-- Campus Highlight Card -->
          <div class="episup-card highlight-card">
            <div class="hl-top">
              <span class="hl-tag">CAMPUS HIGHLIGHT</span>
              <span class="hl-date">Oct 28</span>
            </div>
            <div class="hl-body">
              <img src="https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=120" alt="Global Mosaic" class="hl-thumb" />
              <div>
                <strong class="hl-title">Global Mosaic '25</strong>
                <p class="hl-sub">60+ Country Booths</p>
                <a routerLink="/events" class="hl-link">Learn more →</a>
              </div>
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
  `]
})
export class CalendarComponent {
  onlyRegistered = false;

  calendarDays: CalendarDay[] = [
    // Week 1
    { dayNum: 28, isCurrentMonth: false, events: [] },
    { dayNum: 29, isCurrentMonth: false, events: [] },
    { dayNum: 30, isCurrentMonth: false, events: [] },
    { dayNum: 1, isCurrentMonth: true, events: [{ title: 'Office Hours...', type: 'academic' }] },
    { dayNum: 2, isCurrentMonth: true, events: [] },
    { dayNum: 3, isCurrentMonth: true, events: [{ title: 'CS Colloquium', type: 'academic' }] },
    { dayNum: 4, isCurrentMonth: true, events: [] },

    // Week 2
    { dayNum: 5, isCurrentMonth: true, events: [] },
    { dayNum: 6, isCurrentMonth: true, events: [] },
    { dayNum: 7, isCurrentMonth: true, events: [] },
    { dayNum: 8, isCurrentMonth: true, events: [{ title: 'AI Lab Paper...', time: '6:00 PM', type: 'workshop' }] },
    { dayNum: 9, isCurrentMonth: true, events: [] },
    { dayNum: 10, isCurrentMonth: true, events: [] },
    { dayNum: 11, isCurrentMonth: true, events: [] },

    // Week 3
    { dayNum: 12, isCurrentMonth: true, events: [{ title: 'Debate Union...', time: '5:00 PM', type: 'club' }] },
    { dayNum: 13, isCurrentMonth: true, events: [] },
    { dayNum: 14, isCurrentMonth: true, events: [] },
    { 
      dayNum: 15, 
      isCurrentMonth: true, 
      isToday: true, 
      isSelected: true,
      events: [
        { title: 'HackForge 20...', time: '10:00 AM', type: 'workshop' },
        { title: 'Rowing Practice', type: 'sports' }
      ] 
    },
    { dayNum: 16, isCurrentMonth: true, events: [] },
    { dayNum: 17, isCurrentMonth: true, events: [{ title: 'Quant & Tech...', time: '5:30 PM', type: 'academic' }] },
    { dayNum: 18, isCurrentMonth: true, events: [] },

    // Week 4
    { dayNum: 19, isCurrentMonth: true, events: [] },
    { dayNum: 20, isCurrentMonth: true, events: [] },
    { dayNum: 21, isCurrentMonth: true, events: [{ title: 'Solar Wind Tu...', time: '2:00 PM', type: 'club' }] },
    { dayNum: 22, isCurrentMonth: true, events: [] },
    { dayNum: 23, isCurrentMonth: true, events: [] },
    { dayNum: 24, isCurrentMonth: true, events: [{ title: 'Midterm Drop...', time: '11:59 PM EST', type: 'deadline' }] },
    { dayNum: 25, isCurrentMonth: true, events: [] },

    // Week 5
    { dayNum: 26, isCurrentMonth: true, events: [] },
    { dayNum: 27, isCurrentMonth: true, events: [] },
    { dayNum: 28, isCurrentMonth: true, events: [{ title: 'Global Mosai...', time: '7:00 PM', type: 'club' }] },
    { dayNum: 29, isCurrentMonth: true, events: [] },
    { dayNum: 30, isCurrentMonth: true, events: [] },
    { dayNum: 31, isCurrentMonth: true, events: [{ title: 'Campus Fall S...', type: 'academic' }] },
    { dayNum: 1, isCurrentMonth: false, events: [] },
  ];

  selectDay(day: CalendarDay): void {
    this.calendarDays.forEach(d => d.isSelected = false);
    day.isSelected = true;
  }

  private toast = inject(ToastService);

  prevMonth(): void {
    this.toast.info('Calendar View', 'Switched to September 2025');
  }

  nextMonth(): void {
    this.toast.info('Calendar View', 'Switched to November 2025');
  }

  goToToday(): void {
    this.calendarDays.forEach(d => d.isSelected = d.isToday);
    this.toast.info('Current Day', 'Jumped to today (Wednesday, October 15, 2025)');
  }

  subscribeFeed(): void {
    navigator.clipboard?.writeText('webcal://campusconnect.episup.edu/feed/ical');
    this.toast.success('iCal Feed URL Copied', 'Direct sync link webcal://campusconnect.episup.edu/feed/ical copied to clipboard.');
  }

  addSchedule(): void {
    this.toast.success('Schedule Builder', 'Drafting personal schedule event for Oct 15, 2025.');
  }

  rsvpEvent(): void {
    this.toast.success('RSVP Confirmed', 'Seat reserved for AI Society General Body Meeting.');
  }
}
