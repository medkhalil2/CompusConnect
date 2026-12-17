import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { EventService } from '../../../core/services/event.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/api/error-message';
import { Event } from '../../../core/models';

@Component({
  selector: 'app-event-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatIconModule,
  ],
  template: `
  <div class="event-detail-page" *ngIf="view() === 'loading'">
    <div class="page-container">
      <div class="episup-card content-card" role="status">Loading event…</div>
    </div>
  </div>

  <div class="event-detail-page" *ngIf="view() === 'notFound'">
    <div class="page-container">
      <div class="episup-card content-card state-card" role="alert" data-testid="event-not-found">
        <h1 class="card-heading">Event not found</h1>
        <p class="overview-body">This event does not exist or is no longer available.</p>
        <a routerLink="/events" class="btn-primary">Back to events</a>
      </div>
    </div>
  </div>

  <div class="event-detail-page" *ngIf="view() === 'error'">
    <div class="page-container">
      <div class="episup-card content-card state-card" role="alert" data-testid="event-load-error">
        <h1 class="card-heading">Could not load this event</h1>
        <p class="overview-body">{{ loadError() }}</p>
        <button class="btn-primary" (click)="retry()">Try again</button>
      </div>
    </div>
  </div>

  <div class="event-detail-page" *ngIf="view() === 'ready' && event() as ev">
    <div class="page-container">

      <!-- Breadcrumbs -->
      <nav class="breadcrumb-nav" aria-label="Breadcrumb">
        <a routerLink="/events">Events</a>
        <span class="bc-sep">/</span>
        <span class="bc-current">{{ ev.title }}</span>
      </nav>

      <!-- Hero Banner with Cover Photo & Overlays -->
      <div class="hero-cover-block">
        <img *ngIf="ev.coverImageUrl" [src]="ev.coverImageUrl" [alt]="ev.title" class="cover-img" />
        <div class="cover-gradient"></div>
        
        <div class="cover-content">
          <div class="cover-tags-row">
            <span class="cover-tag badge-dark">{{ categoryLabel(ev) }}</span>
            <span class="cover-tag badge-dark" *ngIf="ev.badge">{{ ev.badge }}</span>
            <span class="cover-tag badge-crimson" *ngIf="spotsLeft(ev) !== null">{{ spotsLeft(ev) }} SPOTS LEFT</span>
          </div>

          <h1 class="cover-title">{{ ev.title }}</h1>
        </div>
      </div>

      <!-- Summary Info Bar -->
      <div class="episup-card summary-bar">
        <div class="summary-item">
          <span class="sum-label">DATE & SCHEDULE</span>
          <strong class="sum-val">{{ ev.startDate | date:'MMMM d, y • h:mm a' }} - {{ ev.endDate | date:'h:mm a' }}</strong>
        </div>

        <div class="summary-item">
          <span class="sum-label">LOCATION</span>
          <strong class="sum-val">{{ ev.location }}<ng-container *ngIf="ev.isOnline"> • Online</ng-container></strong>
        </div>

        <div class="summary-item capacity-item">
          <div class="sum-cap-top">
            <span class="sum-label">CAPACITY</span>
            <span class="sum-val-mono" *ngIf="ev.maxCapacity; else unlimitedSum">{{ ev.currentRegistrations }} / {{ ev.maxCapacity }} Filled</span>
            <ng-template #unlimitedSum><span class="sum-val-mono">{{ ev.currentRegistrations }} registered</span></ng-template>
          </div>
          <div class="episup-progress-track" *ngIf="ev.maxCapacity">
            <div class="episup-progress-fill" [style.width.%]="fillPercent(ev)"></div>
          </div>
        </div>

        <div class="summary-item" *ngIf="ev.perks?.length">
          <span class="sum-label">PERKS INCLUDED</span>
          <strong class="sum-val">{{ ev.perks!.join(' • ') }}</strong>
        </div>
      </div>

      <!-- Main 2-Column Layout -->
      <div class="detail-columns-grid">
        
        <!-- Left Column: Overview, Agenda, Prerequisites, Speakers (65%) -->
        <div class="left-content">
          
          <!-- Overview & Mission -->
          <div class="episup-card content-card">
            <div class="card-title-row">
              <mat-icon class="card-icon text-crimson">flag</mat-icon>
              <h2 class="card-heading">Overview & Mission</h2>
            </div>
            
            <p class="overview-body">{{ ev.description }}</p>
          </div>

          <!-- Sprint Agenda -->
          <div class="episup-card content-card" *ngIf="ev.agenda?.length">
            <div class="card-title-row">
              <div class="title-left">
                <mat-icon class="card-icon text-crimson">timeline</mat-icon>
                <h2 class="card-heading">Sprint Agenda</h2>
              </div>
            </div>

            <div class="agenda-timeline">
              <div class="agenda-item" *ngFor="let ag of ev.agenda">
                <div class="agenda-time-box">
                  <span class="ag-time">{{ ag.time }}</span>
                  <span class="ag-duration">{{ ag.duration }}</span>
                </div>
                <div class="agenda-details">
                  <div class="ag-title-line">
                    <strong class="ag-title">{{ ag.title }}</strong>
                    <span class="ag-badge">{{ ag.location }}</span>
                  </div>
                  <p class="ag-desc" *ngIf="ag.description">{{ ag.description }}</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Prerequisites & Environment -->
          <div class="episup-card content-card" *ngIf="ev.prerequisites?.length">
            <div class="card-title-row">
              <mat-icon class="card-icon text-crimson">tune</mat-icon>
              <h2 class="card-heading">Prerequisites & Environment</h2>
            </div>

            <div class="prereqs-grid">
              <div class="prereq-box" *ngFor="let pre of ev.prerequisites">
                <div class="prereq-top">
                  <mat-icon class="text-crimson">{{ pre.icon }}</mat-icon>
                  <strong>{{ pre.title }}</strong>
                </div>
                <p>{{ pre.desc }}</p>
              </div>
            </div>
          </div>

          <!-- Keynote Speakers & Lead Mentors -->
          <div class="episup-card content-card" *ngIf="ev.speakers?.length">
            <div class="card-title-row">
              <mat-icon class="card-icon text-crimson">record_voice_over</mat-icon>
              <h2 class="card-heading">Keynote Speakers & Lead Mentors</h2>
            </div>

            <div class="speakers-grid">
              <div class="speaker-card" *ngFor="let spk of ev.speakers">
                <img [src]="spk.avatarUrl" [alt]="spk.name" class="speaker-avatar" />
                <strong class="speaker-name">{{ spk.name }}</strong>
                <span class="speaker-role">{{ spk.role }}</span>
                <span class="speaker-org">{{ spk.org }}</span>
              </div>
            </div>
          </div>

        </div>

        <!-- Right Column: RSVP Widget, Attendee Perks, Host Club, Admin (35%) -->
        <div class="right-sidebar">
          
          <!-- Registration Card -->
          <div class="episup-card rsvp-widget">
            <div class="rsvp-top-row">
              <span class="rsvp-sublabel">REGISTRATION STATUS</span>
            </div>

            <h3 class="admission-title" *ngIf="ev.statusLabel" data-testid="registration-status">{{ ev.statusLabel }}</h3>

            <div class="capacity-stat-box">
              <div class="cap-header">
                <span>COMMUNITY</span>
                <strong *ngIf="ev.maxCapacity; else unlimitedCap">{{ ev.currentRegistrations }} / {{ ev.maxCapacity }} Filled</strong>
                <ng-template #unlimitedCap><strong>{{ ev.currentRegistrations }} registered</strong></ng-template>
              </div>
              <div class="episup-progress-track" *ngIf="ev.maxCapacity">
                <div class="episup-progress-fill" [style.width.%]="fillPercent(ev)"></div>
              </div>
              <div class="cap-footnote">
                <span class="remaining-highlight" *ngIf="spotsLeft(ev) !== null">{{ spotsLeft(ev) }} spots remaining</span>
                <span class="waitlist-warning" *ngIf="ev.maxCapacity && ev.waitlistEnabled">Waitlist triggers automatically at {{ ev.maxCapacity }} spots.</span>
              </div>
            </div>

            <div class="rsvp-result" *ngIf="registration() as reg" data-testid="rsvp-result">
              <ng-container *ngIf="reg.status === 'waitlisted'; else confirmedTpl">
                <strong>You are on the waitlist</strong>
                <span *ngIf="reg.waitlistPosition">Position #{{ reg.waitlistPosition }}</span>
              </ng-container>
              <ng-template #confirmedTpl>
                <strong>You are registered</strong>
                <span *ngIf="reg.ticketCode">Ticket #{{ reg.ticketCode }}</span>
              </ng-template>
            </div>

            <button class="btn-primary w-full rsvp-confirm-btn" data-testid="rsvp-button"
                    [disabled]="submitting() || !!registration() || !auth.isAuthenticated()"
                    (click)="confirmRsvp()">
              <mat-icon>confirmation_number</mat-icon>
              <span>{{ submitting() ? 'REGISTERING…' : (registration() ? 'ALREADY REGISTERED' : 'CONFIRM RSVP & CLAIM TICKET') }}</span>
            </button>

            <div class="quick-action-row">
              <button class="btn-ghost btn-sm" (click)="addToCalendar()">
                <mat-icon>calendar_month</mat-icon>
                <span>Add to Cal</span>
              </button>
              <button class="btn-ghost btn-sm" (click)="shareEvent()">
                <mat-icon>share</mat-icon>
                <span>Share Event</span>
              </button>
            </div>
          </div>

          <!-- Included Attendee Perks -->
          <div class="episup-card widget-box" *ngIf="ev.perks?.length">
            <h4 class="widget-heading">
              <mat-icon class="text-crimson">redeem</mat-icon>
              Included Attendee Perks
            </h4>

            <ul class="perks-list">
              <li *ngFor="let perk of ev.perks">
                <mat-icon class="perk-check">check_circle</mat-icon>
                <div>
                  <strong>{{ perk }}</strong>
                </div>
              </li>
            </ul>
          </div>

          <!-- Organized by Club Card -->
          <div class="episup-card widget-box" *ngIf="ev.clubName || ev.host">
            <div class="club-host-top">
              <div>
                <strong class="host-club-name">{{ ev.clubName || ev.host }}</strong>
                <span class="host-club-sub">Organized by {{ ev.organizerName }}</span>
              </div>
            </div>
          </div>

          <!-- Host Administrative Console -->
          <div class="episup-card widget-box admin-widget" *ngIf="canManage()" data-testid="organizer-tools">
            <div class="admin-top-row">
              <span class="admin-title">HOST ADMINISTRATIVE CONSOLE</span>
              <span class="badge-tag badge-neutral">Organizer</span>
            </div>
            <div class="admin-btns-row">
              <button class="btn-secondary btn-sm" [routerLink]="['/events', ev.id, 'edit']">
                <mat-icon>edit</mat-icon>
                <span>Edit Event</span>
              </button>
              <button class="btn-secondary btn-sm" (click)="exportCsv()">
                <mat-icon>download</mat-icon>
                <span>Export CSV</span>
              </button>
            </div>
          </div>

        </div>

      </div>

    </div>
  </div>
  `,
  styles: [`
  .event-detail-page {
    padding-bottom: 40px;
  }

  .breadcrumb-nav {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.8125rem;
    font-family: var(--font-body);
    margin-bottom: 16px;
    color: var(--neutral-500);

    a {
      color: var(--neutral-600);
      text-decoration: none;
      &:hover { color: var(--primary); }
    }
    .bc-sep { color: #cbd5e1; }
    .bc-current { color: var(--secondary); font-weight: 600; }
  }

  /* Hero Cover */
  .hero-cover-block {
    position: relative;
    border-radius: 16px;
    height: 280px;
    overflow: hidden;
    margin-bottom: 20px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);

    .cover-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .cover-gradient {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(15, 23, 42, 0.95) 0%, rgba(15, 23, 42, 0.4) 60%, rgba(15, 23, 42, 0.2) 100%);
    }

    .cover-content {
      position: absolute;
      bottom: 24px;
      left: 28px;
      right: 28px;
      color: #ffffff;
    }

    .cover-tags-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 10px;
    }

    .cover-tag {
      font-family: var(--font-mono);
      font-size: 0.7rem;
      font-weight: 700;
      padding: 3px 10px;
      border-radius: 4px;
      letter-spacing: 0.04em;

      &.badge-dark {
        background: rgba(255, 255, 255, 0.2);
        backdrop-filter: blur(4px);
        color: #ffffff;
      }
      &.badge-crimson {
        background: var(--primary);
        color: #ffffff;
      }
    }

    .cover-title {
      font-family: var(--font-headline);
      font-size: 2rem;
      font-weight: 800;
      margin: 0;
      color: #ffffff;
      letter-spacing: -0.02em;
      line-height: 1.25;

      @media (max-width: 768px) {
        font-size: 1.5rem;
      }
    }
  }

  /* Summary Bar */
  .summary-bar {
    padding: 16px 24px;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 20px;
    margin-bottom: 24px;

    @media (max-width: 900px) {
      grid-template-columns: repeat(2, 1fr);
    }
    @media (max-width: 550px) {
      grid-template-columns: 1fr;
    }
  }

  .summary-item {
    display: flex;
    flex-direction: column;
    gap: 4px;

    .sum-label {
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      font-weight: 700;
      color: var(--neutral-500);
      letter-spacing: 0.05em;
    }
    .sum-val {
      font-size: 0.8125rem;
      color: var(--secondary);
      font-weight: 600;
    }
    .sum-val-mono {
      font-family: var(--font-mono);
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--secondary);
    }
  }

  .capacity-item {
    .sum-cap-top {
      display: flex;
      justify-content: space-between;
    }
  }

  /* 2-Column Detail Grid */
  .detail-columns-grid {
    display: grid;
    grid-template-columns: 1fr 380px;
    gap: 24px;
    align-items: start;

    @media (max-width: 1024px) {
      grid-template-columns: 1fr;
    }
  }

  /* Content Cards */
  .content-card {
    padding: 24px;
    margin-bottom: 24px;
  }

  .card-title-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 18px;

    .title-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }
  }

  .card-icon {
    font-size: 22px;
    margin-right: 8px;
  }

  .card-heading {
    font-size: 1.125rem;
    font-weight: 700;
    margin: 0;
  }

  .overview-body {
    font-size: 0.875rem;
    line-height: 1.6;
    color: var(--neutral-700);
    margin: 0 0 14px 0;
  }

  /* 3 Highlight Pills */
  .highlight-pills-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14px;
    margin-top: 20px;

    @media (max-width: 640px) {
      grid-template-columns: 1fr;
    }
  }

  .highlight-pill {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 14px;
    display: flex;
    gap: 12px;

    mat-icon { font-size: 22px; flex-shrink: 0; }

    strong {
      display: block;
      font-size: 0.8125rem;
      color: var(--secondary);
      margin-bottom: 4px;
    }
    p {
      font-size: 0.75rem;
      color: var(--neutral-600);
      margin: 0;
      line-height: 1.4;
    }
  }

  /* Agenda Timeline */
  .agenda-timeline {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .agenda-item {
    display: flex;
    gap: 16px;
    padding-bottom: 16px;
    border-bottom: 1px solid #f1f5f9;

    &:last-child {
      border-bottom: none;
      padding-bottom: 0;
    }

    @media (max-width: 600px) {
      flex-direction: column;
      gap: 8px;
    }
  }

  .agenda-time-box {
    display: flex;
    flex-direction: column;
    min-width: 90px;
    font-family: var(--font-mono);

    .ag-time {
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--secondary);
    }
    .ag-duration {
      font-size: 0.7rem;
      color: var(--neutral-500);
    }
  }

  .agenda-details {
    flex: 1;
  }

  .ag-title-line {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 4px;
    gap: 10px;

    .ag-title {
      font-size: 0.875rem;
      color: var(--secondary);
    }
    .ag-badge {
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
      padding: 2px 8px;
      border-radius: 4px;
      flex-shrink: 0;
    }
  }

  .ag-desc {
    font-size: 0.775rem;
    color: var(--neutral-600);
    line-height: 1.45;
    margin: 0;
  }

  /* Prerequisites Grid */
  .prereqs-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;

    @media (max-width: 600px) {
      grid-template-columns: 1fr;
    }
  }

  .prereq-box {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 14px;

    .prereq-top {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 6px;

      mat-icon { font-size: 18px; width: 18px; height: 18px; }
      strong { font-size: 0.8125rem; color: var(--secondary); }
    }

    p {
      font-size: 0.75rem;
      color: var(--neutral-600);
      line-height: 1.45;
      margin: 0;
    }
  }

  /* Speakers Grid */
  .speakers-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;

    @media (max-width: 600px) {
      grid-template-columns: 1fr;
    }
  }

  .speaker-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;

    .speaker-avatar {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      object-fit: cover;
      margin-bottom: 10px;
      border: 2px solid #ffffff;
      box-shadow: 0 2px 6px rgba(0,0,0,0.06);
    }

    .speaker-name {
      font-size: 0.875rem;
      color: var(--secondary);
      margin-bottom: 2px;
    }

    .speaker-role {
      font-size: 0.725rem;
      color: var(--neutral-500);
      margin-bottom: 2px;
    }

    .speaker-org {
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      color: var(--primary);
      font-weight: 600;
    }
  }

  /* Q&A */
  .qa-input-box {
    display: flex;
    align-items: center;
    gap: 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 8px 12px;
    margin-bottom: 20px;

    .user-mini-avatar {
      width: 28px;
      height: 28px;
      border-radius: 50%;
    }

    input {
      flex: 1;
      border: none;
      background: transparent;
      outline: none;
      font-size: 0.8125rem;
    }
  }

  .qa-thread-list {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .qa-thread-item {
    border-bottom: 1px solid #f1f5f9;
    padding-bottom: 16px;
    &:last-child { border-bottom: none; padding-bottom: 0; }
  }

  .qa-author-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;

    .qa-author-name {
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--secondary);
    }
    .qa-meta {
      font-size: 0.725rem;
      color: var(--neutral-500);
    }
  }

  .qa-question-text {
    font-size: 0.8125rem;
    color: var(--neutral-700);
    line-height: 1.5;
    margin: 0 0 12px 0;
  }

  .qa-reply-box {
    background: #f8fafc;
    border-left: 3px solid var(--primary);
    border-radius: 0 8px 8px 0;
    padding: 10px 14px;

    .reply-header {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 4px;
      font-size: 0.75rem;

      .reply-icon { font-size: 16px; width: 16px; height: 16px; }
      .reply-meta { color: var(--neutral-500); margin-left: auto; }
    }

    .reply-text {
      font-size: 0.775rem;
      color: var(--neutral-600);
      line-height: 1.45;
      margin: 0;
    }
  }

  /* Right Sidebar */
  .right-sidebar {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .rsvp-widget {
    padding: 24px;
    background: #ffffff;
  }

  .rsvp-top-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;

    .rsvp-sublabel {
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      font-weight: 700;
      color: var(--neutral-500);
    }
  }

  .admission-title {
    font-size: 1.5rem;
    font-weight: 800;
    margin: 0 0 16px 0;
    color: var(--secondary);
  }

  .capacity-stat-box {
    margin-bottom: 18px;

    .cap-header {
      display: flex;
      justify-content: space-between;
      font-family: var(--font-mono);
      font-size: 0.725rem;
      color: var(--neutral-600);
      margin-bottom: 6px;
    }

    .cap-footnote {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin-top: 6px;
      font-size: 0.725rem;

      .remaining-highlight {
        font-weight: 600;
        color: var(--primary);
      }
      .waitlist-warning {
        color: var(--neutral-500);
      }
    }
  }

  .rsvp-confirm-btn {
    padding: 12px 18px;
    font-size: 0.875rem;
    font-weight: 700;
    letter-spacing: 0.02em;
    margin-bottom: 12px;
  }

  .quick-action-row {
    display: flex;
    justify-content: space-around;
    border-top: 1px solid #f1f5f9;
    padding-top: 12px;
  }

  /* Widget Box */
  .widget-box {
    padding: 20px;
  }

  .widget-heading {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.9375rem;
    font-weight: 700;
    margin: 0 0 16px 0;
  }

  .perks-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;

    li {
      display: flex;
      gap: 10px;

      .perk-check {
        font-size: 18px;
        color: var(--primary);
        flex-shrink: 0;
        margin-top: 2px;
      }

      strong {
        display: block;
        font-size: 0.8125rem;
        color: var(--secondary);
      }
      p {
        font-size: 0.725rem;
        color: var(--neutral-500);
        margin: 2px 0 0 0;
        line-height: 1.35;
      }
    }
  }

  /* Club Host Top */
  .club-host-top {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 14px;

    .club-crest-logo {
      width: 40px;
      height: 40px;
      border-radius: 8px;
      background: var(--primary);
      color: #ffffff;
      font-family: var(--font-headline);
      font-weight: 800;
      font-size: 0.875rem;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .host-club-name {
      display: block;
      font-size: 0.875rem;
      color: var(--secondary);
    }
    .host-club-sub {
      font-size: 0.725rem;
      color: var(--neutral-500);
    }
  }

  .host-club-details {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 0.75rem;

    .club-contact-line {
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--neutral-600);

      mat-icon { font-size: 16px; width: 16px; height: 16px; color: #94a3b8; }
      .ext-icon { margin-left: auto; font-size: 14px; }
    }

    .officer-line {
      margin-top: 6px;
      padding-top: 8px;
      border-top: 1px solid #f1f5f9;
      display: flex;
      justify-content: space-between;
      color: var(--neutral-500);

      strong { color: var(--secondary); }
    }
  }

  .admin-widget {
    background: #f8fafc;

    .admin-top-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;

      .admin-title {
        font-family: var(--font-mono);
        font-size: 0.6875rem;
        font-weight: 700;
        color: var(--neutral-600);
      }
    }

    .admin-btns-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
  }

  .text-crimson { color: var(--primary); }
  .text-blue { color: #2563eb; }
  .text-purple { color: #7e22ce; }
  .text-amber { color: #d97706; }
  .text-secondary { color: var(--secondary); }

  .state-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .rsvp-result {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-bottom: 12px;
    font-size: 0.875rem;
    color: var(--secondary);
  }
  `]
})
export class EventDetailComponent implements OnInit {
  private eventService = inject(EventService);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);
  auth = inject(AuthService);

  event = signal<Event | null>(null);
  /** `notFound` is a real answer from the server (or a route with no id); `error` is any other failure. */
  view = signal<'loading' | 'ready' | 'notFound' | 'error'>('loading');
  loadError = signal('');
  /** True while the RSVP request is in flight; the button is disabled so a second click cannot double-register. */
  submitting = signal(false);

  /** The signed-in user's registration for this event, as the server last reported it. */
  registration = computed(() => {
    const ev = this.event();
    return ev ? this.eventService.getUserRegistration(ev.id) : null;
  });

  /** Organizer tools: admins, the event's organizer, and officers of the hosting club. The server enforces the same. */
  canManage = computed(() => {
    const ev = this.event();
    const user = this.auth.currentUser();
    if (!ev || !user) return false;
    return this.auth.isAdmin() || ev.organizerId === user.id || (!!ev.clubId && this.auth.canManageClub(ev.clubId));
  });

  private eventId: string | null = null;

  async ngOnInit(): Promise<void> {
    this.eventId = this.route.snapshot.paramMap.get('id');
    await this.load();
  }

  retry(): Promise<void> {
    this.view.set('loading');
    return this.load();
  }

  private async load(): Promise<void> {
    if (!this.eventId) {
      this.view.set('notFound');
      return;
    }
    try {
      const evt = await this.eventService.getEvent(this.eventId);
      if (!evt) {
        this.event.set(null);
        this.view.set('notFound');
        return;
      }
      this.event.set(evt);
      this.view.set('ready');
    } catch (err) {
      this.loadError.set(apiErrorMessage(err, 'The server could not be reached. Please try again.'));
      this.view.set('error');
      return;
    }
    if (this.auth.isAuthenticated()) {
      // The register call is authoritative (it answers 409 when already registered); this only seeds the button state.
      try {
        await this.eventService.loadMyRegistrations();
      } catch {
        // Left as "not registered"; the server decides on click.
      }
    }
  }

  async confirmRsvp(): Promise<void> {
    const ev = this.event();
    if (!ev || this.submitting()) return;
    this.submitting.set(true);
    try {
      const reg = await this.eventService.registerForEvent(ev.id);
      if (reg.status === 'waitlisted') {
        this.toast.info(
          'Added to the waitlist',
          reg.waitlistPosition ? `You are #${reg.waitlistPosition} on the waitlist for ${ev.title}.` : `You are on the waitlist for ${ev.title}.`,
        );
      } else {
        this.toast.success('RSVP Confirmed!', `Ticket pass #${reg.ticketCode} claimed for ${ev.title}.`);
      }
      await this.refreshEvent(ev.id);
    } catch (err) {
      this.toast.error('Could not register', apiErrorMessage(err, 'Registration failed. Please try again.'));
    } finally {
      this.submitting.set(false);
    }
  }

  /** The registration already succeeded; a failed re-read only leaves the counts one step behind. */
  private async refreshEvent(id: string): Promise<void> {
    try {
      const fresh = await this.eventService.getEvent(id);
      if (fresh) this.event.set(fresh);
    } catch {
      // Counts refresh on the next load.
    }
  }

  categoryLabel(ev: Event): string {
    return EventService.getCategoryLabel(ev.category).toUpperCase();
  }

  spotsLeft(ev: Event): number | null {
    return ev.maxCapacity ? Math.max(ev.maxCapacity - ev.currentRegistrations, 0) : null;
  }

  fillPercent(ev: Event): number {
    return ev.maxCapacity ? Math.min(100, Math.round((ev.currentRegistrations / ev.maxCapacity) * 100)) : 0;
  }

  addToCalendar(): void {
    const ev = this.event();
    if (!ev) return;
    const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const text = (s: string) => s.replace(/[\\;,]/g, m => `\\${m}`).replace(/\r?\n/g, '\\n');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Campus Connect//EN',
      'BEGIN:VEVENT',
      `UID:${ev.id}@campus-connect`,
      `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${stamp(ev.startDate)}`,
      `DTEND:${stamp(ev.endDate)}`,
      `SUMMARY:${text(ev.title)}`,
      `LOCATION:${text(ev.location)}`,
      `DESCRIPTION:${text(ev.shortDescription ?? ev.description)}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    this.download(`${ev.id}.ics`, 'text/calendar', ics);
    this.toast.info('Calendar file ready', 'Open the downloaded .ics file to add this event to your calendar.');
  }

  async shareEvent(): Promise<void> {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(window.location.href);
      this.toast.success('Link Copied', 'Direct event link copied to clipboard.');
    } catch {
      this.toast.error('Could not copy link', 'Copy the address from your browser instead.');
    }
  }

  async exportCsv(): Promise<void> {
    const ev = this.event();
    if (!ev) return;
    try {
      const rows = await this.eventService.getEventRegistrations(ev.id);
      const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csv = [
        ['registrationId', 'userId', 'status', 'waitlistPosition', 'ticketCode', 'registeredAt', 'checkedInAt'].join(','),
        ...rows.map(r => [r.id, r.userId, r.status, r.waitlistPosition, r.ticketCode, r.registeredAt.toISOString(), r.checkedInAt?.toISOString()].map(cell).join(',')),
      ].join('\r\n');
      this.download(`${ev.id}-registrations.csv`, 'text/csv', csv);
      this.toast.success('Export Ready', `Downloaded ${rows.length} registrations.`);
    } catch (err) {
      this.toast.error('Export failed', apiErrorMessage(err, 'Could not load the attendee list.'));
    }
  }

  private download(filename: string, mime: string, content: string): void {
    const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}
