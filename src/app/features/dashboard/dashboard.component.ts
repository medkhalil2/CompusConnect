import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { EventService } from '../../core/services/event.service';
import { ClubService } from '../../core/services/club.service';
import { NotificationService } from '../../core/services/notification.service';
import { AnnouncementService } from '../../core/services/announcement.service';
import { apiErrorMessage } from '../../core/api/error-message';
import { Announcement, Club, Event } from '../../core/models';

const DAY = 86_400_000;
/** Accent colours the badges rotate through; they carry no meaning. */
const TONES = ['blue', 'purple', 'cyan'] as const;

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatIconModule,
  ],
  template: `
  <div class="dashboard-page">
    <div class="page-container">

      <!-- Gradient Hero Banner -->
      <section class="hero-banner" role="region" aria-label="Welcome banner">
        <div class="hero-content">
          <div class="term-pill">
            <span class="dot"></span>
            <span>{{ today | date: 'EEEE, MMMM d' }}</span>
          </div>
          <h1 class="hero-title">Welcome back, {{ auth.currentUser()?.firstName }}!</h1>
          <p class="hero-subtitle">{{ summary() }}</p>
        </div>
        <div class="hero-actions">
          <button class="hero-btn-primary" routerLink="/events">
            <mat-icon>event</mat-icon>
            <span>Browse Events</span>
          </button>
          <button class="hero-btn-ghost" routerLink="/profile">
            <mat-icon>confirmation_number</mat-icon>
            <span>My Registrations</span>
          </button>
          <button class="hero-btn-ghost" routerLink="/clubs">
            <mat-icon>groups</mat-icon>
            <span>Explore Clubs</span>
          </button>
        </div>
      </section>

      <!-- 4 Stat Metric Cards -->
      <section class="stats-row" aria-label="Key metrics">
        <div class="stat-card">
          <div class="stat-main">
            <span class="stat-meta">UPCOMING EVENTS</span>
            <div class="stat-value-row">
              <span class="stat-number">{{ registered().length }}</span>
              <span class="stat-unit">registered</span>
            </div>
            <div class="stat-subtext">
              <span class="dot-indicator blue"></span>
              @if (registered()[0]; as next) {
                <span>Next: {{ next.startDate | date: 'EEE, MMM d • h:mm a' }}</span>
              } @else {
                <span>Nothing scheduled</span>
              }
            </div>
          </div>
          <div class="stat-icon-badge blue">
            <mat-icon>calendar_today</mat-icon>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-main">
            <span class="stat-meta">MY CLUBS</span>
            <div class="stat-value-row">
              <span class="stat-number">{{ clubService.myMemberships().length }}</span>
              <span class="stat-unit">active joined</span>
            </div>
            <div class="stat-subtext">
              <span class="dot-indicator purple"></span>
              <span>{{ leadershipCount() }} leadership {{ leadershipCount() === 1 ? 'office' : 'offices' }}</span>
            </div>
          </div>
          <div class="stat-icon-badge purple">
            <mat-icon>groups</mat-icon>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-main">
            <span class="stat-meta">NOTIFICATIONS</span>
            <div class="stat-value-row">
              <span class="stat-number">{{ notificationService.unreadCount() }}</span>
              <span class="stat-unit">unread</span>
            </div>
            <div class="stat-subtext">
              <span class="dot-indicator amber"></span>
              <span>{{ notificationService.unreadCount() > 0 ? 'Waiting in your inbox' : 'All caught up' }}</span>
            </div>
          </div>
          <div class="stat-icon-badge amber">
            <mat-icon>notifications</mat-icon>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-main">
            <span class="stat-meta">WAITLISTED</span>
            <div class="stat-value-row">
              <span class="stat-number">{{ waitlistedCount() }}</span>
              <span class="stat-unit">on waitlists</span>
            </div>
            <div class="stat-subtext">
              <span class="dot-indicator gray"></span>
              <span>You are notified if a seat opens</span>
            </div>
          </div>
          <div class="stat-icon-badge gray">
            <mat-icon>hourglass_empty</mat-icon>
          </div>
        </div>
      </section>

      <!-- Main 2-Column Content Grid -->
      <div class="dashboard-grid">

        <!-- Left Column: Registered Events & Featured Events (65%) -->
        <div class="left-col">

          <!-- Registered Events Section -->
          <div class="episup-card section-card">
            <div class="section-header">
              <div class="section-title-wrap">
                <mat-icon class="section-icon text-crimson">event_available</mat-icon>
                <h2 class="section-title">My Registered Events</h2>
              </div>
              <a routerLink="/profile" class="action-link">View All Registrations →</a>
            </div>

            <div class="registered-events-list">
              @for (e of registered(); track e.id) {
              <div class="registered-event-item">
                <div class="date-badge">
                  <span class="date-month">{{ e.startDate | date: 'MMM' | uppercase }}</span>
                  <span class="date-day">{{ e.startDate | date: 'dd' }}</span>
                </div>
                <div class="event-info-col">
                  <div class="meta-line">
                    <span class="tag-chip chip-confirmed">{{ registrationLabel(e) }}</span>
                    <span class="meta-dot">•</span>
                    <span class="meta-time-hint">{{ startsIn(e) }}</span>
                  </div>
                  <h3 class="event-heading">
                    <a [routerLink]="['/events', e.id]">{{ e.title }}</a>
                  </h3>
                  <div class="event-details-row">
                    <span class="detail-item">
                      <mat-icon>schedule</mat-icon>
                      {{ e.startDate | date: 'h:mm a' }} - {{ e.endDate | date: 'h:mm a' }}
                    </span>
                    <span class="detail-item">
                      <mat-icon>{{ e.isOnline ? 'videocam' : 'place' }}</mat-icon>
                      {{ e.isOnline ? 'Online' : e.location }}
                    </span>
                  </div>
                  <div class="pill-tags-row">
                    <span class="event-subpill">{{ categoryLabel(e) }}</span>
                    @for (tag of e.tags.slice(0, 2); track tag) {
                      <span class="event-subpill">{{ tag }}</span>
                    }
                  </div>
                </div>
                <div class="event-actions-col">
                  <a [routerLink]="['/events', e.id]" class="btn-primary btn-sm">View Ticket</a>
                  <button class="btn-ghost btn-sm" (click)="cancelRegistration(e)">Cancel</button>
                </div>
              </div>
              } @empty {
                <p class="empty-note">You have no upcoming registrations. <a routerLink="/events" class="action-link">Browse events →</a></p>
              }
            </div>
          </div>

          <!-- Featured Events Section -->
          <div class="featured-events-block">
            <div class="featured-header">
              <div>
                <h2 class="featured-title">Upcoming Events</h2>
                <p class="featured-subtitle">What is coming up on campus that you have not registered for</p>
              </div>
              <div class="filter-pills">
                <span class="filter-label">Filter:</span>
                <button class="filter-btn" [class.active]="featuredFilter() === 'all'" (click)="featuredFilter.set('all')">All</button>
                <button class="filter-btn" [class.active]="featuredFilter() === 'academic'" (click)="featuredFilter.set('academic')">Academic</button>
                <button class="filter-btn" [class.active]="featuredFilter() === 'career'" (click)="featuredFilter.set('career')">Career</button>
              </div>
            </div>

            <div class="featured-grid">
              @for (e of featured(); track e.id) {
              <div class="episup-card featured-card">
                <div class="card-img-wrapper">
                  @if (e.coverImageUrl) {
                    <img [src]="e.coverImageUrl" [alt]="e.title" />
                  }
                  <span class="category-chip" [ngClass]="e.category">{{ categoryLabel(e) | uppercase }}</span>
                  <span class="date-overlay-chip">{{ e.startDate | date: 'MMM d • h:mm a' }}</span>
                </div>
                <div class="card-body">
                  <div class="host-line">
                    <span class="host-name">Organized by {{ e.clubName || e.organizerName }}</span>
                    @if (fillPercent(e) >= 90) {
                      <span class="high-demand-badge">Filling fast</span>
                    }
                  </div>
                  <h3 class="card-title">
                    <a [routerLink]="['/events', e.id]">{{ e.title }}</a>
                  </h3>
                  <p class="card-desc">{{ e.shortDescription || (e.description | slice: 0 : 120) }}</p>

                  <div class="capacity-block">
                    <div class="capacity-labels">
                      @if (e.maxCapacity) {
                        <span>Capacity: {{ e.currentRegistrations }}/{{ e.maxCapacity }} spots filled</span>
                        <span class="pct">{{ fillPercent(e) }}%</span>
                      } @else {
                        <span>{{ e.currentRegistrations }} registered</span>
                      }
                    </div>
                    @if (e.maxCapacity) {
                      <div class="episup-progress-track">
                        <div class="episup-progress-fill" [style.width.%]="fillPercent(e)"></div>
                      </div>
                    }
                  </div>

                  <div class="card-footer-row">
                    <div class="loc-text">
                      <mat-icon>place</mat-icon>
                      <span>{{ e.isOnline ? 'Online' : e.location }}</span>
                    </div>
                    <a class="btn-primary btn-sm" [routerLink]="['/events', e.id]">View Event</a>
                  </div>
                </div>
              </div>
              } @empty {
                <p class="empty-note">No upcoming events to show right now.</p>
              }
            </div>
          </div>
        </div>

        <!-- Right Column: Pinned Announcements, My Clubs, Recommended Clubs (35%) -->
        <div class="right-col">

          <!-- Pinned Announcements -->
          <div class="episup-card widget-card">
            <div class="widget-header">
              <div class="widget-title-wrap">
                <mat-icon class="widget-icon text-crimson">push_pin</mat-icon>
                <h3 class="widget-title">Pinned Announcements</h3>
              </div>
              <span class="badge-tag badge-crimson">{{ pinned().length }} PINNED</span>
            </div>

            <div class="announcements-mini-list">
              @for (a of pinned(); track a.id) {
              <div class="announcement-mini-item">
                <div class="ann-top">
                  <span class="ann-label" [ngClass]="announcementTone(a)">{{ typeLabel(a) | uppercase }}</span>
                  <span class="ann-expiry">{{ a.expireAt ? 'Expires ' + (a.expireAt | date: 'MMM d') : (a.publishAt | date: 'MMM d') }}</span>
                </div>
                <h4 class="ann-heading">{{ a.title }}</h4>
                <p class="ann-snippet">{{ a.content | slice: 0 : 110 }}{{ a.content.length > 110 ? '…' : '' }}</p>
                <div class="ann-footer">
                  <span class="ann-author">By: {{ a.authorName }}</span>
                  <a [routerLink]="['/announcements', a.id]" class="ann-link">Read →</a>
                </div>
              </div>
              } @empty {
                <p class="empty-note">Nothing is pinned right now.</p>
              }
            </div>
          </div>

          <!-- My Clubs -->
          <div class="episup-card widget-card">
            <div class="widget-header">
              <div class="widget-title-wrap">
                <mat-icon class="widget-icon text-blue">groups</mat-icon>
                <h3 class="widget-title">My Clubs</h3>
              </div>
              <a routerLink="/clubs" class="action-link-sm">Manage</a>
            </div>

            <div class="my-clubs-list">
              @for (c of myClubs(); track c.id; let i = $index) {
              <div class="club-row-item" [routerLink]="['/clubs', c.id]">
                <div class="club-short-badge" [ngClass]="tone(i)">{{ initials(c.name) }}</div>
                <div class="club-details">
                  <strong class="club-name">{{ c.name }}</strong>
                  <span class="club-members">{{ c.memberCount }} members</span>
                </div>
                <span class="membership-pill" [ngClass]="roleClass(c.id)">{{ roleLabel(c.id) }}</span>
              </div>
              } @empty {
                <p class="empty-note">You have not joined a club yet.</p>
              }
            </div>
          </div>

          <!-- Recommended Clubs -->
          <div class="episup-card widget-card">
            <div class="widget-header">
              <div class="widget-title-wrap">
                <mat-icon class="widget-icon text-neutral">explore</mat-icon>
                <h3 class="widget-title">Recommended Clubs</h3>
              </div>
              <a routerLink="/clubs" class="action-link-sm">Explore All →</a>
            </div>

            <div class="recommended-clubs-list">
              @for (c of recommended(); track c.id; let i = $index) {
              <div class="rec-club-item">
                <div class="rec-icon-box" [ngClass]="tone(i)">
                  <mat-icon>groups</mat-icon>
                </div>
                <div class="rec-info">
                  <strong class="rec-name">{{ c.name }}</strong>
                  <span class="rec-sub">{{ c.memberCount }} members • {{ c.category }}</span>
                </div>
                <button class="btn-join" (click)="joinClub(c)">{{ c.requiresApproval ? '+ Request' : '+ Join' }}</button>
              </div>
              } @empty {
                <p class="empty-note">No clubs to recommend right now.</p>
              }
            </div>
          </div>

        </div>
      </div>

    </div>
  </div>
  `,
  styles: [`
  .dashboard-page {
    padding-bottom: 24px;
  }

  /* Gradient Hero Banner */
  .hero-banner {
    position: relative;
    border-radius: 16px;
    padding: 32px 36px;
    margin-bottom: 24px;
    background: linear-gradient(115deg, #9E1B32 0%, #681120 45%, #e8d7de 90%, #f6eff2 100%);
    color: #ffffff;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 24px;
    box-shadow: 0 4px 20px rgba(158, 27, 50, 0.12);

    @media (max-width: 900px) {
      flex-direction: column;
      align-items: flex-start;
      padding: 24px 20px;
    }
  }

  .hero-content {
    max-width: 680px;
  }

  .term-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: rgba(255, 255, 255, 0.18);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.25);
    border-radius: 20px;
    padding: 4px 12px;
    font-family: var(--font-mono);
    font-size: 0.75rem;
    font-weight: 600;
    margin-bottom: 12px;
    color: #ffffff;

    .dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background-color: #ffffff;
    }
  }

  .hero-title {
    font-family: var(--font-headline);
    font-size: 2.25rem;
    font-weight: 800;
    margin: 0 0 8px 0;
    color: #ffffff;
    letter-spacing: -0.03em;
  }

  .hero-subtitle {
    font-size: 0.9375rem;
    line-height: 1.5;
    color: rgba(255, 255, 255, 0.9);
    margin: 0;
  }

  .hero-actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
    flex-shrink: 0;

    @media (max-width: 900px) {
      flex-direction: row;
      flex-wrap: wrap;
      width: 100%;
    }
  }

  .hero-btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    background-color: #821527;
    color: #ffffff;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 8px;
    padding: 9px 16px;
    font-family: var(--font-body);
    font-weight: 600;
    font-size: 0.875rem;
    cursor: pointer;
    transition: all 0.15s ease;

    &:hover {
      background-color: #6d1020;
    }

    mat-icon { font-size: 18px; width: 18px; height: 18px; }

    .key-hint {
      background: rgba(255, 255, 255, 0.2);
      border-radius: 4px;
      padding: 1px 6px;
      font-size: 0.7rem;
      font-family: var(--font-mono);
    }
  }

  .hero-btn-ghost {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: rgba(255, 255, 255, 0.85);
    color: var(--secondary);
    border: 1px solid rgba(255, 255, 255, 0.4);
    border-radius: 8px;
    padding: 9px 16px;
    font-family: var(--font-body);
    font-weight: 600;
    font-size: 0.875rem;
    cursor: pointer;
    transition: all 0.15s ease;

    &:hover {
      background: #ffffff;
    }

    mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--neutral-600); }
  }

  /* Stats Row */
  .stats-row {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
    margin-bottom: 24px;

    @media (max-width: 992px) {
      grid-template-columns: repeat(2, 1fr);
    }
    @media (max-width: 550px) {
      grid-template-columns: 1fr;
    }
  }

  .stat-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 18px 20px;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }

  .stat-meta {
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    font-weight: 700;
    color: var(--neutral-500);
    letter-spacing: 0.05em;
    display: block;
    margin-bottom: 4px;
  }

  .stat-value-row {
    display: flex;
    align-items: baseline;
    gap: 6px;
    margin-bottom: 6px;
  }

  .stat-number {
    font-family: var(--font-headline);
    font-size: 1.875rem;
    font-weight: 800;
    color: var(--secondary);
    line-height: 1;
  }

  .stat-unit {
    font-size: 0.8125rem;
    font-weight: 500;
    color: var(--neutral-600);
  }

  .stat-subtext {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.75rem;
    color: var(--neutral-500);
  }

  .dot-indicator {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    &.blue { background-color: #3b82f6; }
    &.purple { background-color: #8b5cf6; }
    &.amber { background-color: #f59e0b; }
    &.gray { background-color: #64748b; }
  }

  .stat-icon-badge {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;

    mat-icon { font-size: 20px; width: 20px; height: 20px; }

    &.blue { background: #eff6ff; color: #2563eb; }
    &.purple { background: #f5f3ff; color: #7c3aed; }
    &.amber { background: #fffbeb; color: #d97706; }
    &.gray { background: #f1f5f9; color: #475569; }
  }

  /* 2-Column Grid */
  .dashboard-grid {
    display: grid;
    grid-template-columns: 1fr 380px;
    gap: 24px;
    align-items: start;

    @media (max-width: 1024px) {
      grid-template-columns: 1fr;
    }
  }

  /* Left Column */
  .section-card {
    padding: 24px;
    margin-bottom: 24px;
  }

  .section-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
  }

  .section-title-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .section-icon {
    font-size: 22px;
  }

  .section-title {
    font-size: 1.125rem;
    font-weight: 700;
    margin: 0;
  }

  .action-link {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--primary);
    text-decoration: none;
    &:hover { text-decoration: underline; }
  }

  /* Registered Events List */
  .registered-events-list {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .registered-event-item {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 16px;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    background: #ffffff;
    transition: border-color 0.15s ease;

    &:hover {
      border-color: #cbd5e1;
    }

    @media (max-width: 640px) {
      flex-direction: column;
      align-items: flex-start;
    }
  }

  .date-badge {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 8px 12px;
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 58px;

    .date-month {
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      font-weight: 700;
      color: var(--neutral-500);
      line-height: 1;
    }
    .date-day {
      font-family: var(--font-headline);
      font-size: 1.5rem;
      font-weight: 800;
      color: var(--secondary);
      line-height: 1.1;
    }
  }

  .event-info-col {
    flex: 1;
    min-width: 0;
  }

  .meta-line {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 4px;
  }

  .tag-chip {
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    font-weight: 600;
    padding: 2px 7px;
    border-radius: 4px;

    &.chip-confirmed {
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
    }
  }

  .meta-dot { color: #94a3b8; }
  .meta-time-hint { font-size: 0.75rem; color: #64748b; font-weight: 500; }
  .meta-online-check { font-size: 0.75rem; color: #059669; font-weight: 500; }

  .event-heading {
    font-size: 0.9375rem;
    font-weight: 700;
    margin: 0 0 6px 0;

    a {
      color: var(--secondary);
      text-decoration: none;
      &:hover { color: var(--primary); }
    }
  }

  .event-details-row {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    font-size: 0.775rem;
    color: var(--neutral-600);
    margin-bottom: 8px;

    .detail-item {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      mat-icon { font-size: 15px; width: 15px; height: 15px; color: #94a3b8; }
    }
  }

  .pill-tags-row {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }

  .event-subpill {
    background: #f1f5f9;
    color: #475569;
    font-size: 0.6875rem;
    font-family: var(--font-mono);
    padding: 2px 8px;
    border-radius: 4px;
  }

  .event-actions-col {
    display: flex;
    flex-direction: column;
    gap: 6px;
    flex-shrink: 0;

    @media (max-width: 640px) {
      flex-direction: row;
      width: 100%;
    }
  }

  .btn-sm {
    padding: 6px 14px;
    font-size: 0.8125rem;
  }

  /* Featured Events */
  .featured-events-block {
    margin-top: 28px;
  }

  .featured-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    margin-bottom: 16px;
  }

  .featured-title {
    font-size: 1.125rem;
    font-weight: 700;
    margin: 0 0 4px 0;
  }

  .featured-subtitle {
    font-size: 0.8125rem;
    color: var(--neutral-500);
    margin: 0;
  }

  .filter-pills {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .filter-label {
    font-size: 0.75rem;
    color: var(--neutral-500);
    margin-right: 4px;
  }

  .filter-btn {
    border: none;
    background: #f1f5f9;
    color: var(--neutral-600);
    padding: 4px 10px;
    border-radius: 6px;
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;

    &.active {
      background: var(--primary);
      color: #ffffff;
    }
  }

  .featured-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;

    @media (max-width: 640px) {
      grid-template-columns: 1fr;
    }
  }

  .featured-card {
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .card-img-wrapper {
    position: relative;
    height: 140px;
    background: #0f172a;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0.9;
    }

    .category-chip {
      position: absolute;
      top: 10px;
      left: 10px;
      font-family: var(--font-mono);
      font-size: 0.65rem;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 4px;
      background: #475569;
      color: #ffffff;

      &.academic { background: #0284c7; color: #ffffff; }
      &.career { background: #d97706; color: #ffffff; }
    }

    .date-overlay-chip {
      position: absolute;
      bottom: 8px;
      left: 10px;
      background: rgba(15, 23, 42, 0.8);
      backdrop-filter: blur(4px);
      color: #ffffff;
      font-family: var(--font-mono);
      font-size: 0.7rem;
      padding: 2px 8px;
      border-radius: 4px;
    }
  }

  .card-body {
    padding: 16px;
    display: flex;
    flex-direction: column;
    flex: 1;
  }

  .host-line {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 6px;
  }

  .host-name {
    font-size: 0.725rem;
    color: var(--neutral-500);
    font-weight: 500;
  }

  .high-demand-badge {
    font-size: 0.6875rem;
    font-family: var(--font-mono);
    color: var(--primary);
    font-weight: 600;
  }

  .recruiters-badge {
    font-size: 0.6875rem;
    font-family: var(--font-mono);
    background: #f1f5f9;
    color: #334155;
    padding: 2px 6px;
    border-radius: 4px;
    font-weight: 600;
  }

  .card-title {
    font-size: 0.9375rem;
    font-weight: 700;
    margin: 0 0 6px 0;
    a {
      color: var(--secondary);
      text-decoration: none;
      &:hover { color: var(--primary); }
    }
  }

  .card-desc {
    font-size: 0.775rem;
    line-height: 1.4;
    color: var(--neutral-600);
    margin: 0 0 14px 0;
    flex: 1;
  }

  .capacity-block {
    margin-bottom: 14px;
  }

  .capacity-labels {
    display: flex;
    justify-content: space-between;
    font-size: 0.7rem;
    font-family: var(--font-mono);
    color: var(--neutral-500);
    margin-bottom: 4px;

    .pct {
      font-weight: 700;
      color: var(--secondary);
    }
  }

  .card-footer-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-top: 1px solid #f1f5f9;
    padding-top: 12px;
  }

  .loc-text {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.75rem;
    color: var(--neutral-500);
    mat-icon { font-size: 15px; width: 15px; height: 15px; }
  }

  /* Right Column Widgets */
  .right-col {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .widget-card {
    padding: 20px;
  }

  .widget-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;
  }

  .widget-title-wrap {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .widget-icon { font-size: 18px; width: 18px; height: 18px; }

  .widget-title {
    font-size: 0.9375rem;
    font-weight: 700;
    margin: 0;
  }

  .action-link-sm {
    font-size: 0.75rem;
    color: var(--primary);
    font-weight: 600;
    text-decoration: none;
  }

  /* Pinned Announcements List */
  .announcements-mini-list {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .announcement-mini-item {
    border-bottom: 1px solid #f1f5f9;
    padding-bottom: 12px;
    &:last-child {
      border-bottom: none;
      padding-bottom: 0;
    }
  }

  .ann-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 4px;
  }

  .ann-label {
    font-family: var(--font-mono);
    font-size: 0.65rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    padding: 1px 6px;
    border-radius: 4px;

    &.red { background: #fdf2f4; color: var(--primary); }
    &.amber { background: #fffbeb; color: #b45309; }
    &.blue { background: #eff6ff; color: #1d4ed8; }
  }

  .ann-expiry {
    font-size: 0.7rem;
    color: var(--neutral-400);
    font-family: var(--font-mono);
  }

  .ann-heading {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--secondary);
    margin: 0 0 4px 0;
    line-height: 1.3;
  }

  .ann-snippet {
    font-size: 0.75rem;
    color: var(--neutral-600);
    margin: 0 0 6px 0;
    line-height: 1.4;
  }

  .ann-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.7rem;
  }

  .ann-author {
    color: var(--neutral-500);
  }

  .ann-link {
    color: var(--primary);
    font-weight: 600;
    text-decoration: none;
  }

  /* My Clubs List */
  .my-clubs-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .club-row-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 10px;
    border-radius: 8px;
    cursor: pointer;
    transition: background 0.15s ease;

    &:hover {
      background: #f8fafc;
    }
  }

  .club-short-badge {
    width: 34px;
    height: 34px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-mono);
    font-size: 0.75rem;
    font-weight: 700;

    &.blue { background: #e0f2fe; color: #0369a1; }
    &.purple { background: #f3e8ff; color: #7e22ce; }
    &.cyan { background: #ecfeff; color: #0e7490; }
  }

  .club-details {
    flex: 1;
    display: flex;
    flex-direction: column;
  }

  .club-name {
    font-size: 0.8125rem;
    color: var(--secondary);
  }

  .club-members {
    font-size: 0.7rem;
    color: var(--neutral-500);
  }

  .membership-pill {
    font-size: 0.6875rem;
    font-family: var(--font-mono);
    padding: 2px 8px;
    border-radius: 4px;

    &.member { background: #eff6ff; color: #2563eb; }
    &.lead { background: #fdf2f4; color: var(--primary); font-weight: 600; }
  }

  /* Recommended Clubs List */
  .recommended-clubs-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .rec-club-item {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .rec-icon-box {
    width: 32px;
    height: 32px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;

    mat-icon { font-size: 18px; width: 18px; height: 18px; }

    &.purple { background: #faf5ff; color: #7e22ce; }
    &.blue { background: #eff6ff; color: #1d4ed8; }
    &.cyan { background: #ecfeff; color: #0891b2; }
  }

  .rec-info {
    flex: 1;
    display: flex;
    flex-direction: column;
  }

  .rec-name {
    font-size: 0.8125rem;
    color: var(--secondary);
  }

  .rec-sub {
    font-size: 0.7rem;
    color: var(--neutral-500);
  }

  .btn-join {
    background: #f1f5f9;
    border: 1px solid #e2e8f0;
    color: var(--secondary);
    padding: 4px 10px;
    border-radius: 6px;
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;

    &:hover {
      background: var(--primary);
      color: #ffffff;
      border-color: var(--primary);
    }
  }

  .empty-note {
    margin: 0;
    padding: 8px 0;
    font-size: 0.8125rem;
    color: var(--neutral-500);
  }
  `]
})

export class DashboardComponent implements OnInit {
  auth = inject(AuthService);
  readonly eventService = inject(EventService);
  readonly clubService = inject(ClubService);
  readonly notificationService = inject(NotificationService);
  private readonly announcementService = inject(AnnouncementService);
  private readonly toast = inject(ToastService);

  readonly today = new Date();
  readonly featuredFilter = signal<'all' | 'academic' | 'career'>('all');

  /** The user's registrations that have not ended, soonest first. */
  readonly registered = computed(() =>
    this.eventService
      .myRegistrations()
      .filter(e => e.endDate.getTime() >= Date.now())
      .sort((a, b) => a.startDate.getTime() - b.startDate.getTime()),
  );

  readonly waitlistedCount = computed(() => this.registered().filter(e => this.eventService.getUserRegistration(e.id)?.status === 'waitlisted').length);

  readonly leadershipCount = computed(() => {
    const roles = this.auth.clubRoles();
    return this.clubService.myMemberships().filter(c => roles[c.id] === 'officer' || roles[c.id] === 'president').length;
  });

  readonly summary = computed(() => {
    const weekEnd = Date.now() + 7 * DAY;
    const thisWeek = this.registered().filter(e => e.startDate.getTime() <= weekEnd).length;
    return thisWeek === 0
      ? 'You have nothing scheduled this week. Browse events to find something to attend.'
      : `You have ${thisWeek} ${thisWeek === 1 ? 'event' : 'events'} scheduled this week.`;
  });

  readonly featured = computed(() => {
    const registeredIds = new Set(this.registered().map(e => e.id));
    const filter = this.featuredFilter();
    return this.eventService
      .upcomingEvents()
      .filter(e => !registeredIds.has(e.id) && (filter === 'all' || e.category === filter))
      .slice(0, 2);
  });

  readonly pinned = computed(() => this.announcementService.pinnedAnnouncements().slice(0, 3));

  readonly myClubs = computed(() => this.clubService.myMemberships().slice(0, 5));

  /** Approved public clubs the user has no membership of in any state (not joined, not asked, not declined). */
  readonly recommended = computed(() => {
    const mine = new Set(this.clubService.myMemberships().map(c => c.id));
    return this.clubService
      .clubs()
      .filter(c => c.isPublic && c.approvalStatus === 'approved' && !c.isJoined && !c.myMembershipStatus && !mine.has(c.id))
      .sort((a, b) => b.memberCount - a.memberCount)
      .slice(0, 3);
  });

  ngOnInit(): void {
    void this.load();
  }

  /** Reads every section independently; one failing section does not blank the others, and is reported once. */
  async load(): Promise<void> {
    const results = await Promise.allSettled([
      this.eventService.loadMyRegistrations(),
      this.eventService.getEvents({ dateFrom: new Date(), sortBy: 'startDate', sortOrder: 'asc', limit: 12 }),
      this.clubService.getMyClubs(),
      this.clubService.getClubs({ limit: 12, sortBy: 'members', sortOrder: 'desc' }),
      this.announcementService.getAnnouncements({ isPinned: true, limit: 5 }),
      this.notificationService.refreshUnreadCount(),
    ]);
    const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (failed) this.toast.error('Some dashboard data could not be loaded', apiErrorMessage(failed.reason, 'Try refreshing the page.'));
  }

  categoryLabel(event: Event): string {
    return EventService.getCategoryLabel(event.category);
  }

  typeLabel(a: Announcement): string {
    return AnnouncementService.getTypeLabel(a.type);
  }

  announcementTone(a: Announcement): 'red' | 'amber' | 'blue' {
    if (a.type === 'emergency') return 'red';
    return a.type === 'academic' ? 'amber' : 'blue';
  }

  fillPercent(event: Event): number {
    return event.maxCapacity ? Math.min(100, Math.round((event.currentRegistrations / event.maxCapacity) * 100)) : 0;
  }

  registrationLabel(event: Event): string {
    const reg = this.eventService.getUserRegistration(event.id);
    if (reg?.status === 'waitlisted') return `Waitlisted${reg.waitlistPosition ? ` #${reg.waitlistPosition}` : ''}`;
    return `Confirmed${reg?.ticketCode ? ` #${reg.ticketCode}` : ''}`;
  }

  startsIn(event: Event): string {
    const now = Date.now();
    if (event.startDate.getTime() <= now) return 'Happening now';
    const days = Math.ceil((event.startDate.getTime() - now) / DAY);
    if (days <= 1) return 'Within a day';
    return `In ${days} days`;
  }

  tone(index: number): string {
    return TONES[index % TONES.length]!;
  }

  initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 3).map(w => w[0]!.toUpperCase()).join('');
  }

  roleLabel(clubId: string): string {
    const role = this.auth.clubRoles()[clubId];
    return role === 'president' ? 'President' : role === 'officer' ? 'Officer' : 'Member';
  }

  roleClass(clubId: string): 'lead' | 'member' {
    return this.auth.clubRoles()[clubId] === 'member' || !this.auth.clubRoles()[clubId] ? 'member' : 'lead';
  }

  async cancelRegistration(event: Event): Promise<void> {
    try {
      await this.eventService.cancelRegistration(event.id);
    } catch (err) {
      this.toast.error('Could not cancel your registration', apiErrorMessage(err));
      return;
    }
    this.toast.success('Registration Cancelled', `Your registration for ${event.title} has been withdrawn.`);
  }

  async joinClub(club: Club): Promise<void> {
    try {
      const membership = await this.clubService.joinClub(club.id);
      if (membership.status === 'pending') {
        this.toast.info('Membership Requested', `Your request to join ${club.name} is waiting for an officer to approve it.`);
      } else {
        this.toast.success('Membership Enrolled', `You have joined ${club.name}.`);
      }
    } catch (err) {
      this.toast.error('Could not join club', apiErrorMessage(err, 'Joining failed. Please try again.'));
    }
  }
}
