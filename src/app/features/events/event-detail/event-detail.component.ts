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
    <div class="wrap">
      <div class="panel" role="status">Loading event…</div>
    </div>
  </div>

  <div class="event-detail-page" *ngIf="view() === 'notFound'">
    <div class="wrap">
      <div class="panel state-card" role="alert" data-testid="event-not-found">
        <h1 class="disp state-title">Event not found</h1>
        <p class="overview-body">This event does not exist or is no longer available.</p>
        <a routerLink="/events" class="btn-primary">Back to events</a>
      </div>
    </div>
  </div>

  <div class="event-detail-page" *ngIf="view() === 'error'">
    <div class="wrap">
      <div class="panel state-card" role="alert" data-testid="event-load-error">
        <h1 class="disp state-title">Could not load this event</h1>
        <p class="overview-body">{{ loadError() }}</p>
        <button type="button" class="btn-primary" (click)="retry()">Try again</button>
      </div>
    </div>
  </div>

  <div class="event-detail-page" *ngIf="view() === 'ready' && event() as ev">
    <div class="wrap">

      <nav class="breadcrumb-nav" aria-label="Breadcrumb">
        <a routerLink="/events">Events</a>
        <span class="bc-sep" aria-hidden="true">/</span>
        <span class="bc-current">{{ ev.title }}</span>
      </nav>

      <div class="hero-cover-block">
        <img *ngIf="ev.coverImageUrl" [src]="ev.coverImageUrl" alt="" class="cover-img" (error)="$any($event.target).remove()" />

        <div class="cover-content">
          <div class="cover-tags-row">
            <span class="cover-tag">{{ categoryLabel(ev) }}</span>
            <span class="cover-tag" *ngIf="ev.badge">{{ ev.badge }}</span>
            <span class="cover-tag hot" *ngIf="spotsLeft(ev) !== null">{{ spotsLeft(ev) }} {{ spotsLeft(ev) === 1 ? 'spot' : 'spots' }} left</span>
          </div>

          <div class="cover-date disp">{{ ev.startDate | date: 'dd' }}<span>{{ ev.startDate | date: 'MMM' | uppercase }}</span></div>
          <h1 class="cover-title disp">{{ ev.title }}</h1>
        </div>
      </div>

      <div class="summary-bar">
        <div class="summary-item">
          <span class="sum-label">Date and schedule</span>
          <strong class="sum-val">{{ ev.startDate | date:'MMMM d, y • h:mm a' }} - {{ ev.endDate | date:'h:mm a' }}</strong>
        </div>

        <div class="summary-item">
          <span class="sum-label">Location</span>
          <strong class="sum-val">{{ ev.location }}<ng-container *ngIf="ev.isOnline"> • Online</ng-container></strong>
        </div>

        <div class="summary-item capacity-item">
          <div class="sum-cap-top">
            <span class="sum-label">Capacity</span>
            <span class="sum-val-mono" *ngIf="ev.maxCapacity; else unlimitedSum">{{ ev.currentRegistrations }} / {{ ev.maxCapacity }} Filled</span>
            <ng-template #unlimitedSum><span class="sum-val-mono">{{ ev.currentRegistrations }} registered</span></ng-template>
          </div>
          <div class="episup-progress-track" *ngIf="ev.maxCapacity">
            <div class="episup-progress-fill" [style.width.%]="fillPercent(ev)"></div>
          </div>
        </div>

        <div class="summary-item" *ngIf="ev.perks?.length">
          <span class="sum-label">Perks included</span>
          <strong class="sum-val">{{ ev.perks!.join(' • ') }}</strong>
        </div>
      </div>

      <div class="detail-columns-grid">

        <div class="left-content">

          <section class="panel">
            <h2 class="card-heading">About this event</h2>
            <p class="overview-body">{{ ev.description }}</p>
          </section>

          <section class="panel" *ngIf="ev.agenda?.length">
            <h2 class="card-heading">Agenda</h2>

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
          </section>

          <section class="panel" *ngIf="ev.prerequisites?.length">
            <h2 class="card-heading">Prerequisites and environment</h2>

            <div class="prereqs-grid">
              <div class="prereq-box" *ngFor="let pre of ev.prerequisites">
                <div class="prereq-top">
                  <mat-icon class="text-crimson">{{ pre.icon }}</mat-icon>
                  <strong>{{ pre.title }}</strong>
                </div>
                <p>{{ pre.desc }}</p>
              </div>
            </div>
          </section>

          <section class="panel" *ngIf="ev.speakers?.length">
            <h2 class="card-heading">Speakers and mentors</h2>

            <div class="speakers-grid">
              <div class="speaker-card" *ngFor="let spk of ev.speakers">
                <img *ngIf="spk.avatarUrl" [src]="spk.avatarUrl" [alt]="spk.name" class="speaker-avatar" (error)="$any($event.target).remove()" />
                <strong class="speaker-name">{{ spk.name }}</strong>
                <span class="speaker-role">{{ spk.role }}</span>
                <span class="speaker-org">{{ spk.org }}</span>
              </div>
            </div>
          </section>

        </div>

        <aside class="right-sidebar">

          <div class="panel rsvp-widget">
            <span class="rsvp-sublabel">Registration status</span>

            <h3 class="admission-title disp" *ngIf="ev.statusLabel" data-testid="registration-status">{{ ev.statusLabel }}</h3>

            <div class="capacity-stat-box">
              <div class="cap-header">
                <span>Community</span>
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

            <button type="button" class="btn-primary rsvp-confirm-btn" data-testid="rsvp-button"
                    [disabled]="submitting() || !!registration() || !auth.isAuthenticated()"
                    (click)="confirmRsvp()">
              <mat-icon>confirmation_number</mat-icon>
              <span>{{ submitting() ? 'Registering…' : (registration() ? 'Already registered' : 'Confirm RSVP and claim ticket') }}</span>
            </button>

            <div class="quick-action-row">
              <button type="button" class="btn-ghost btn-sm" (click)="addToCalendar()">
                <mat-icon>calendar_month</mat-icon>
                <span>Add to calendar</span>
              </button>
              <button type="button" class="btn-ghost btn-sm" (click)="shareEvent()">
                <mat-icon>share</mat-icon>
                <span>Share event</span>
              </button>
            </div>
          </div>

          <div class="panel widget-box" *ngIf="ev.perks?.length">
            <h4 class="widget-heading">Included attendee perks</h4>

            <ul class="perks-list">
              <li *ngFor="let perk of ev.perks">
                <mat-icon class="perk-check">check_circle</mat-icon>
                <strong>{{ perk }}</strong>
              </li>
            </ul>
          </div>

          <div class="panel widget-box" *ngIf="ev.clubName || ev.host">
            <div class="club-host-top">
              <strong class="host-club-name">{{ ev.clubName || ev.host }}</strong>
              <span class="host-club-sub">Organized by {{ ev.organizerName }}</span>
            </div>
          </div>

          <div class="panel widget-box admin-widget" *ngIf="canManage()" data-testid="organizer-tools">
            <div class="admin-top-row">
              <h4 class="widget-heading">Organizer tools</h4>
              <span class="badge-tag badge-neutral">Organizer</span>
            </div>
            <div class="admin-btns-row">
              <button type="button" class="btn-secondary btn-sm" [routerLink]="['/events', ev.id, 'edit']">
                <mat-icon>edit</mat-icon>
                <span>Edit event</span>
              </button>
              <button type="button" class="btn-secondary btn-sm" (click)="exportCsv()">
                <mat-icon>download</mat-icon>
                <span>Export CSV</span>
              </button>
            </div>
          </div>

        </aside>

      </div>

    </div>
  </div>
  `,
  styles: [`
  :host { display: flex; flex: 1; flex-direction: column; }

  .event-detail-page {
    flex: 1;
    background: var(--bg-page);
    color: var(--ink);
    font-family: var(--font-body);
    font-size: 15px;
    line-height: 1.45;
    padding-bottom: 64px;
  }
  .event-detail-page :is(a, button):focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }
  .wrap { max-width: 1440px; margin: 0 auto; padding: 24px 40px 0; }
  .disp { font-family: var(--font-display); font-weight: 800; text-transform: uppercase; line-height: 0.86; margin: 0; }

  .breadcrumb-nav { display: flex; align-items: center; gap: 8px; font-size: 14px; margin-bottom: 16px; color: var(--mute); min-width: 0; }
  .breadcrumb-nav a { color: var(--ink); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--hot); flex: none; }
  .breadcrumb-nav a:hover { color: var(--hot); }
  .bc-current { color: var(--mute); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .panel { background: var(--bg-card); border: 1px solid var(--line); border-radius: 12px; padding: 24px; }
  .left-content .panel { margin-bottom: 16px; }

  /* Poster hero */
  .hero-cover-block {
    position: relative; isolation: isolate; border-radius: 12px; overflow: hidden; min-height: 420px; margin-bottom: 16px;
    background: var(--bg-card); border: 1px solid var(--line); display: flex; align-items: flex-end;
  }
  .cover-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; }
  .hero-cover-block::before {
    content: ''; position: absolute; inset: 0; z-index: -1;
    background: linear-gradient(180deg, rgba(18, 11, 13, 0.15) 20%, rgba(18, 11, 13, 0.92) 100%);
  }
  .cover-content { padding: 32px; width: 100%; color: var(--ink); }
  .cover-tags-row { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
  .cover-tag {
    background: rgba(18, 11, 13, 0.78); border-left: 3px solid var(--hot); border-radius: 2px;
    padding: 3px 8px; font-size: 12px; font-weight: 600; color: var(--ink);
  }
  .cover-tag.hot { border-left-color: var(--ink); color: var(--hot); }
  .cover-date { font-weight: 900; font-size: 160px; line-height: 0.8; color: var(--ink); margin-bottom: 14px; }
  .cover-date span { font-size: 0.28em; letter-spacing: 0.02em; margin-left: 14px; }
  .cover-title { font-size: clamp(40px, 5vw, 72px); color: var(--ink); max-width: 18em; overflow-wrap: anywhere; }

  /* Summary strip */
  .summary-bar {
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 24px;
    background: var(--bg-card); border: 1px solid var(--line); border-radius: 12px; padding: 20px 24px;
  }
  .summary-item { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .sum-label { font-size: 13px; font-weight: 500; color: var(--mute); }
  .sum-val { font-size: 15px; color: var(--ink); font-weight: 600; }
  .sum-val-mono { font-size: 14px; font-weight: 600; color: var(--ink); }
  .sum-cap-top { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 4px; flex-wrap: wrap; }

  .detail-columns-grid { display: grid; grid-template-columns: 1fr 380px; gap: 24px; align-items: start; }
  .left-content { min-width: 0; }

  .card-heading { font-size: 18px; font-weight: 600; margin: 0 0 16px; color: var(--ink); }
  .overview-body { font-size: 15px; line-height: 1.6; color: var(--ink); margin: 0; white-space: pre-line; }

  .agenda-timeline { display: flex; flex-direction: column; }
  .agenda-item { display: flex; gap: 16px; padding: 14px 0; border-top: 1px solid var(--line); }
  .agenda-item:first-child { border-top: 0; padding-top: 0; }
  .agenda-item:last-child { padding-bottom: 0; }
  .agenda-time-box { display: flex; flex-direction: column; min-width: 96px; }
  .ag-time { font-family: var(--font-display); font-weight: 800; font-size: 22px; line-height: 1; color: var(--ink); }
  .ag-duration { font-size: 13px; color: var(--mute); margin-top: 4px; }
  .agenda-details { flex: 1; min-width: 0; }
  .ag-title-line { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; gap: 10px; flex-wrap: wrap; }
  .ag-title { font-size: 15px; color: var(--ink); }
  .ag-badge { font-size: 12px; border: 1px solid var(--line); color: var(--mute); padding: 2px 8px; border-radius: 6px; }
  .ag-desc { font-size: 14px; color: var(--mute); margin: 0; }

  .prereqs-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
  .prereq-box { border: 1px solid var(--line); border-radius: 10px; padding: 14px; }
  .prereq-top { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
  .prereq-top mat-icon { font-size: 18px; width: 18px; height: 18px; }
  .prereq-top strong { font-size: 15px; color: var(--ink); }
  .prereq-box p { font-size: 14px; color: var(--mute); margin: 0; }

  .speakers-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
  .speaker-card { border: 1px solid var(--line); border-radius: 10px; padding: 16px; display: flex; flex-direction: column; align-items: center; text-align: center; }
  .speaker-avatar { width: 64px; height: 64px; border-radius: 50%; object-fit: cover; margin-bottom: 10px; border: 1.5px solid var(--line); }
  .speaker-name { font-size: 15px; color: var(--ink); margin-bottom: 2px; }
  .speaker-role { font-size: 14px; color: var(--mute); margin-bottom: 2px; }
  .speaker-org { font-size: 13px; color: var(--hot); font-weight: 600; }

  /* Sidebar */
  .right-sidebar { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
  .rsvp-sublabel { display: block; font-size: 13px; font-weight: 500; color: var(--mute); margin-bottom: 8px; }
  .admission-title { font-size: 40px; font-weight: 800; margin: 0 0 16px; color: var(--ink); }
  .capacity-stat-box { margin-bottom: 18px; }
  .cap-header { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; color: var(--mute); margin-bottom: 8px; }
  .cap-header strong { color: var(--ink); font-weight: 600; }
  .cap-footnote { display: flex; flex-direction: column; gap: 2px; margin-top: 8px; font-size: 14px; }
  .remaining-highlight { font-weight: 600; color: var(--hot); }
  .waitlist-warning { color: var(--mute); }

  .rsvp-result {
    display: flex; flex-direction: column; gap: 2px; margin-bottom: 12px; font-size: 14px; color: var(--ink);
    border: 1px solid var(--line); border-left: 3px solid var(--hot); border-radius: 8px; padding: 10px 12px; background: var(--bg-page);
  }
  .rsvp-confirm-btn { width: 100%; min-height: 44px; margin-bottom: 12px; font-weight: 600; }
  .quick-action-row { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; border-top: 1px solid var(--line); padding-top: 12px; }
  .quick-action-row button { min-height: 36px; }

  .widget-box { padding: 20px; }
  .widget-heading { font-size: 16px; font-weight: 600; margin: 0 0 14px; color: var(--ink); }
  .perks-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 10px; }
  .perks-list li { display: flex; gap: 10px; align-items: flex-start; }
  .perk-check { font-size: 18px; width: 18px; height: 18px; color: var(--hot); flex: none; margin-top: 2px; }
  .perks-list strong { font-size: 14px; font-weight: 500; color: var(--ink); }

  .club-host-top { display: flex; flex-direction: column; gap: 2px; }
  .host-club-name { font-size: 16px; color: var(--ink); }
  .host-club-sub { font-size: 14px; color: var(--mute); }

  .admin-top-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; gap: 8px; }
  .admin-top-row .widget-heading { margin: 0; }
  .admin-btns-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .admin-btns-row button { min-height: 36px; }

  .text-crimson { color: var(--hot); }

  .state-card { display: flex; flex-direction: column; align-items: flex-start; gap: 16px; }
  .state-title { font-size: clamp(40px, 6vw, 64px); color: var(--ink); }

  @media (max-width: 1000px) {
    .wrap { padding: 16px 20px 0; }
    .detail-columns-grid { grid-template-columns: 1fr; }
    .right-sidebar { order: -1; }
    .summary-bar { grid-template-columns: repeat(2, 1fr); }
    .hero-cover-block { min-height: 360px; }
    .cover-content { padding: 20px; }
    .cover-date { font-size: 110px; }
  }

  @media (max-width: 600px) {
    .summary-bar { grid-template-columns: 1fr; padding: 16px; }
    .panel { padding: 18px; }
    .prereqs-grid, .speakers-grid { grid-template-columns: 1fr; }
    .agenda-item { flex-direction: column; gap: 6px; }
    .cover-date { font-size: 88px; }
    .admission-title { font-size: 34px; }
    .admin-btns-row { grid-template-columns: 1fr; }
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
