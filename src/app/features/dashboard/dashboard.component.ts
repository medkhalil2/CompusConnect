import { Component, OnInit, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { EventService } from '../../core/services/event.service';
import { ClubService } from '../../core/services/club.service';
import { NotificationService } from '../../core/services/notification.service';
import { AnnouncementService } from '../../core/services/announcement.service';
import { apiErrorMessage } from '../../core/api/error-message';
import { Announcement, Club, Event } from '../../core/models';

const DAY = 86_400_000;
/** The board shows one hero poster, two beside it and three smaller ones. */
const BOARD_SIZE = 6;

/** One event pinned to the board: the user's own registration, or an open event they have not joined. */
interface Poster {
  event: Event;
  kind: 'registered' | 'waitlisted' | 'open';
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
  <div class="dashboard-page">
    @if (emergency(); as alert) {
      <a class="ticker" [routerLink]="['/announcements', alert.id]">
        <b>{{ typeLabel(alert) }}</b>
        <span>{{ alert.title }} — {{ alert.content | slice: 0 : 120 }}{{ alert.content.length > 120 ? '…' : '' }} · {{ alert.authorName }}</span>
      </a>
    }

    <div class="wrap">
      <header class="top">
        <h1 class="disp">On the board<br><em>{{ today | date: 'MMMM' }}</em></h1>
        <p class="lede">{{ summary() }}</p>
      </header>

      @if (posters().length > 0) {
      <section class="board" [attr.data-n]="posters().length > 3 ? 3 : posters().length" aria-label="Events on the board">
        @for (p of posters(); track p.event.id; let i = $index) {
        <article class="poster" [ngClass]="slot(i)" [class.registered-event-item]="p.kind !== 'open'">
          @if (p.event.coverImageUrl) {
            <img class="bg" [src]="p.event.coverImageUrl" alt="" loading="lazy" (error)="$any($event.target).remove()" />
          }
          <span class="stamp" [class.wait]="p.kind !== 'registered'">{{ stampLabel(p) }}</span>
          <div class="in">
            <div class="mo">{{ p.event.startDate | date: 'EEE' }} · {{ categoryLabel(p.event) }}</div>
            <div class="d">{{ p.event.startDate | date: 'dd' }}<span>{{ p.event.startDate | date: 'MMM' | uppercase }}</span></div>
            <h3><a [routerLink]="['/events', p.event.id]">{{ p.event.title }}</a></h3>
            <div class="meta">
              {{ p.event.startDate | date: 'h:mm a' }} – {{ p.event.endDate | date: 'h:mm a' }} · {{ p.event.isOnline ? 'Online' : p.event.location }}
              @if (p.kind === 'open' && p.event.maxCapacity) {
                · {{ p.event.currentRegistrations }}/{{ p.event.maxCapacity }} filled
              }
            </div>
            <div class="actions">
              @if (p.kind === 'open') {
                <a [routerLink]="['/events', p.event.id]">View event</a>
              } @else {
                <a [routerLink]="['/events', p.event.id]">View ticket</a>
                <button type="button" (click)="cancelRegistration(p.event)" [attr.aria-label]="'Cancel registration for ' + p.event.title">Cancel</button>
              }
            </div>
          </div>
        </article>
        }

        <div class="tally" role="group" aria-label="Your totals">
          <div>
            <b>{{ registered().length }}</b>
            <span>{{ registered().length === 1 ? 'event' : 'events' }}</span>
          </div>
          <div>
            <b>{{ clubService.myMemberships().length }}</b>
            <span>{{ clubService.myMemberships().length === 1 ? 'club' : 'clubs' }}</span>
          </div>
          <div>
            <b>{{ notificationService.unreadCount() }}</b>
            <span>unread</span>
          </div>
        </div>
      </section>
      } @else {
        <p class="empty-note">Nothing on the board yet. <a routerLink="/events">Browse events</a> to register for one.</p>
      }

      @if (registered().length > 5) {
        <p class="more"><a routerLink="/profile">All {{ registered().length }} registrations</a></p>
      }

      <div class="lower">
        <section class="panel" aria-labelledby="pinned-title">
          <h2 id="pinned-title">Pinned</h2>
          <div class="rows">
            @for (a of pinned(); track a.id) {
            <article class="row" [class.hot]="a.type === 'emergency'">
              <span class="k">{{ typeLabel(a) }} · {{ a.authorName }}</span>
              <h3><a [routerLink]="['/announcements', a.id]">{{ a.title }}</a></h3>
              <span class="k">{{ a.expireAt ? 'Expires ' + (a.expireAt | date: 'MMM d') : (a.publishAt | date: 'MMM d') }}</span>
            </article>
            } @empty {
              <p class="empty-note">Nothing is pinned right now.</p>
            }
          </div>
        </section>

        <section class="panel" aria-labelledby="clubs-title">
          <h2 id="clubs-title">My clubs</h2>
          <div class="rows my-clubs-list">
            @for (c of myClubs(); track c.id) {
            <a class="row club-row-item" [routerLink]="['/clubs', c.id]">
              <h3>{{ c.name }}</h3>
              <span class="k">{{ memberLabel(c.memberCount) }} · {{ roleLabel(c.id) }}</span>
            </a>
            } @empty {
              <p class="empty-note">You have not joined a club yet.</p>
            }
          </div>
        </section>

        <section class="panel" aria-labelledby="rec-title">
          <h2 id="rec-title">Recommended clubs</h2>
          <div class="rows recommended-clubs-list">
            @for (c of recommended(); track c.id) {
            <div class="row rec">
              <div>
                <h3>{{ c.name }}</h3>
                <span class="k">{{ memberLabel(c.memberCount) }} · {{ c.category }}</span>
              </div>
              <button type="button" (click)="joinClub(c)" [attr.aria-label]="(c.requiresApproval ? 'Request to join ' : 'Join ') + c.name">{{ c.requiresApproval ? 'Request' : 'Join' }}</button>
            </div>
            } @empty {
              <p class="empty-note">No clubs to recommend right now.</p>
            }
          </div>
        </section>
      </div>
    </div>
  </div>
  `,
  styles: [`
  :host { display: flex; flex: 1; flex-direction: column; }

  .dashboard-page {
    --bg: #120b0d;
    --card: #1b1215;
    --ink: #f6eeec;
    --mute: #a79a99;
    --hot: #ff4a63;
    --line: rgba(246, 238, 236, 0.12);
    flex: 1;
    background: var(--bg);
    color: var(--ink);
    font-family: 'Figtree', 'Inter', Arial, sans-serif;
    font-size: 15px;
    line-height: 1.45;
    padding-bottom: 64px;
  }
  .dashboard-page a { color: inherit; text-decoration: none; }
  .dashboard-page :is(a, button):focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }

  .ticker {
    display: flex; align-items: center; gap: 16px; min-height: 36px; padding: 6px 40px;
    background: #9E1B32; color: #fff; font-weight: 500; font-size: 14px;
  }
  .ticker b { background: #fff; color: #9E1B32; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; flex: none; }
  .ticker span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .wrap { max-width: 1440px; margin: 0 auto; padding: 24px 40px 0; }

  .disp { font-family: 'Big Shoulders Display', Impact, sans-serif; font-weight: 800; text-transform: uppercase; line-height: 0.86; margin: 0; }
  .top { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; margin-bottom: 24px; }
  .top h1 { font-size: 88px; color: var(--ink); }
  .top h1 em { font-style: normal; color: var(--hot); }
  .lede { color: var(--mute); text-align: right; max-width: 24em; margin: 0; }

  .board { display: grid; grid-template-columns: repeat(12, 1fr); grid-auto-rows: 128px; gap: 16px; }
  .poster { position: relative; border-radius: 12px; overflow: hidden; background: var(--card); isolation: isolate; }
  .poster .bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; transition: transform 0.4s ease; }
  .poster:hover .bg { transform: scale(1.03); }
  .poster::before {
    content: ''; position: absolute; inset: 0; z-index: -1;
    background: linear-gradient(180deg, rgba(18, 11, 13, 0.15) 20%, rgba(18, 11, 13, 0.92) 100%);
  }
  .poster .in { position: absolute; inset: 0; padding: 20px; display: flex; flex-direction: column; justify-content: flex-end; }
  .poster .mo {
    align-self: flex-start; font-weight: 600; font-size: 12px; background: rgba(18, 11, 13, 0.78);
    border-left: 3px solid var(--hot); padding: 3px 8px; margin-bottom: 10px; border-radius: 2px;
  }
  .poster .d { font-family: 'Big Shoulders Display', Impact, sans-serif; font-weight: 900; line-height: 0.8; letter-spacing: -0.01em; }
  .poster .d span { font-size: 0.28em; letter-spacing: 0.02em; margin-left: 12px; }
  .poster h3 { margin: 0; font-weight: 600; line-height: 1.15; letter-spacing: -0.01em; }
  .poster h3, .poster h3 a { color: var(--ink); }
  .poster h3 a::after { content: ''; position: absolute; inset: 0; }
  .poster .meta { color: rgba(246, 238, 236, 0.78); font-size: 14px; margin-top: 6px; }
  .poster .actions { position: relative; z-index: 2; display: flex; gap: 16px; margin-top: 12px; font-size: 14px; font-weight: 600; }
  .poster .actions a, .poster .actions button {
    background: none; border: 0; padding: 0; color: var(--ink); font: inherit; cursor: pointer;
    text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--hot);
  }
  .poster .actions button { color: var(--mute); }
  .poster .actions :is(a, button):hover { color: var(--hot); }
  .stamp {
    position: absolute; top: 16px; right: 16px; z-index: 1; border: 1.5px solid var(--hot); color: var(--hot);
    padding: 4px 10px; border-radius: 6px; font-weight: 600; font-size: 12px; background: rgba(18, 11, 13, 0.78);
  }
  .stamp.wait { border-color: var(--ink); color: var(--ink); }

  .p1 { grid-column: 1 / 8; grid-row: 1 / 5; }
  .p1 .d { font-size: 220px; margin-bottom: 12px; }
  .p1 h3 { font-size: 34px; max-width: 15em; }
  .p2 { grid-column: 8 / 13; grid-row: 1 / 3; }
  .p3 { grid-column: 8 / 13; grid-row: 3 / 5; }
  .p2 .d, .p3 .d { font-size: 96px; margin-bottom: 8px; }
  .p2 h3, .p3 h3 { font-size: 20px; }
  .small { grid-column: span 3; grid-row: span 2; }
  .small .d { font-size: 68px; margin-bottom: 6px; }
  .small h3 { font-size: 17px; }
  .board[data-n='1'] .p1 { grid-column: 1 / 13; }
  .board[data-n='2'] .p2 { grid-row: 1 / 5; }

  .tally {
    grid-column: span 3; grid-row: span 2; background: var(--card); border: 1px solid var(--line); border-radius: 12px;
    padding: 20px; display: flex; align-items: flex-end; gap: 28px;
  }
  .tally b { display: block; font-family: 'Big Shoulders Display', Impact, sans-serif; font-weight: 800; font-size: 56px; line-height: 0.9; }
  .tally span { display: block; font-size: 12px; color: var(--mute); margin-top: 6px; }

  .more { margin: 16px 0 0; text-align: right; font-weight: 600; }
  .more a { text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--hot); }
  .empty-note { color: var(--mute); margin: 0; }
  .empty-note a { color: var(--ink); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--hot); }

  .lower { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 48px; }
  .panel { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 20px; }
  .panel h2 { margin: 0 0 12px; font-size: 18px; font-weight: 600; color: var(--ink); }
  .rows { display: flex; flex-direction: column; }
  .row { display: flex; flex-direction: column; gap: 2px; padding: 12px 0; border-top: 1px solid var(--line); }
  .row:first-child { border-top: 0; padding-top: 0; }
  .row h3 { margin: 0; font-size: 16px; font-weight: 600; line-height: 1.25; }
  .row .k { color: var(--mute); font-size: 13px; }
  .row.hot .k:first-child { color: var(--hot); }
  .row.rec { flex-direction: row; align-items: center; justify-content: space-between; gap: 12px; }
  .row.rec button {
    flex: none; min-height: 36px; padding: 0 16px; border-radius: 8px; border: 1.5px solid var(--hot);
    background: transparent; color: var(--ink); font: inherit; font-weight: 600; cursor: pointer;
  }
  .row.rec button:hover { background: var(--hot); color: var(--bg); }
  .row h3, .row h3 a { color: var(--ink); }
  a.row:hover h3, .row h3 a:hover { color: var(--hot); }

  @media (prefers-reduced-motion: reduce) {
    .poster .bg { transition: none; }
    .poster:hover .bg { transform: none; }
  }

  @media (max-width: 1000px) {
    .wrap { padding: 16px 20px 0; }
    .ticker { padding: 6px 20px; }
    .top { flex-direction: column; align-items: flex-start; }
    .top h1 { font-size: 64px; }
    .lede { text-align: left; }
    .board { grid-template-columns: 1fr; grid-auto-rows: auto; }
    .poster, .tally, .p1, .p2, .p3, .small, .board[data-n='1'] .p1, .board[data-n='2'] .p2 { grid-column: auto; grid-row: auto; min-height: 280px; }
    .p1 .d { font-size: 140px; }
    .p1 h3 { font-size: 26px; }
    .tally { min-height: 0; }
    .lower { grid-template-columns: 1fr; }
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

  /** The user's registrations that have not ended, soonest first. */
  readonly registered = computed(() =>
    this.eventService
      .myRegistrations()
      .filter(e => e.endDate.getTime() >= Date.now())
      .sort((a, b) => a.startDate.getTime() - b.startDate.getTime()),
  );

  readonly summary = computed(() => {
    const weekEnd = Date.now() + 7 * DAY;
    const thisWeek = this.registered().filter(e => e.startDate.getTime() <= weekEnd).length;
    const name = this.auth.currentUser()?.firstName;
    const lead = name ? `${name}, you have` : 'You have';
    return thisWeek === 0
      ? `${lead} nothing scheduled this week. Browse events to find something to attend.`
      : `${lead} ${thisWeek} ${thisWeek === 1 ? 'event' : 'events'} scheduled this week.`;
  });

  /** Open events the user has not registered for. */
  readonly featured = computed(() => {
    const registeredIds = new Set(this.registered().map(e => e.id));
    return this.eventService
      .upcomingEvents()
      .filter(e => !registeredIds.has(e.id))
      .slice(0, 2);
  });

  /** The board: the user's own events first, then open ones, capped at what the layout holds. */
  readonly posters = computed<Poster[]>(() => {
    const mine = this.registered().slice(0, 5).map((event): Poster => ({
      event,
      kind: this.eventService.getUserRegistration(event.id)?.status === 'waitlisted' ? 'waitlisted' : 'registered',
    }));
    const open = this.featured().map((event): Poster => ({ event, kind: 'open' }));
    return [...mine, ...open].slice(0, BOARD_SIZE);
  });

  readonly pinned = computed(() => this.announcementService.pinnedAnnouncements().slice(0, 3));

  readonly emergency = computed(() => this.pinned().find(a => a.type === 'emergency'));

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

  /** Board position: the hero, the two beside it, then the smaller ones. */
  slot(index: number): string {
    return index === 0 ? 'p1' : index === 1 ? 'p2' : index === 2 ? 'p3' : 'small';
  }

  categoryLabel(event: Event): string {
    return EventService.getCategoryLabel(event.category);
  }

  typeLabel(a: Announcement): string {
    return AnnouncementService.getTypeLabel(a.type);
  }

  fillPercent(event: Event): number {
    return event.maxCapacity ? Math.min(100, Math.round((event.currentRegistrations / event.maxCapacity) * 100)) : 0;
  }

  stampLabel(poster: Poster): string {
    if (poster.kind === 'open') return this.fillPercent(poster.event) >= 90 ? 'Filling fast' : 'Open';
    const reg = this.eventService.getUserRegistration(poster.event.id);
    if (poster.kind === 'waitlisted') return `Waitlisted${reg?.waitlistPosition ? ` #${reg.waitlistPosition}` : ''}`;
    return `Confirmed${reg?.ticketCode ? ` · ${reg.ticketCode}` : ''}`;
  }

  memberLabel(count: number): string {
    return `${count} ${count === 1 ? 'member' : 'members'}`;
  }

  roleLabel(clubId: string): string {
    const role = this.auth.clubRoles()[clubId];
    return role === 'president' ? 'President' : role === 'officer' ? 'Officer' : 'Member';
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
