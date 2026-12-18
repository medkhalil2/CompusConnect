import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { ClubService } from '../../core/services/club.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { apiErrorMessage } from '../../core/api/error-message';
import { Club } from '../../core/models';

@Component({
  selector: 'app-clubs',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatIconModule,
    FormsModule,
  ],
  template: `
  <div class="clubs-page">
    <div class="page-container">
      
      <!-- Page Header -->
      <div class="page-header-row">
        <div>
          <span class="sub-breadcrumb">Episup student engagement · Registered student organizations</span>
          <h1 class="page-title">Student organizations <em>&amp; clubs</em></h1>
          <p class="page-subtitle">
            Connect with active student clubs across academic, cultural, athletic, and creative fields. Engage in peer leadership, hands-on labs, and collaborative campus initiatives.
          </p>
        </div>
        <div class="header-btn-group">
          <button class="btn-ghost" (click)="clearFilters()">
            <mat-icon>refresh</mat-icon>
            <span>Clear filters</span>
          </button>
          <button class="btn-primary" routerLink="/clubs/new">
            <mat-icon>add</mat-icon>
            <span>Start a club</span>
          </button>
        </div>
      </div>

      <div class="episup-card" role="alert" data-testid="clubs-load-error" *ngIf="loadError() as msg">
        <strong>Could not load clubs.</strong> {{ msg }}
        <button class="btn-ghost" (click)="load()">Try again</button>
      </div>

      <!-- 4 Top KPI Metrics -->
      <section class="kpi-grid" aria-label="Club metrics">
        <div class="kpi-card">
          <div class="kpi-content">
            <span class="kpi-label">Active chapters</span>
            <span class="kpi-number" data-testid="kpi-chapters">{{ totalClubs() ?? '—' }}</span>
          </div>
          <div class="kpi-icon-pill blue">
            <mat-icon>groups</mat-icon>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-content">
            <span class="kpi-label">{{ allListed() ? 'Total members' : 'Members (listed clubs)' }}</span>
            <span class="kpi-number" data-testid="kpi-members">{{ totalClubs() === null ? '—' : (totalMembers() | number) }}</span>
          </div>
          <div class="kpi-icon-pill purple">
            <mat-icon>badge</mat-icon>
          </div>
        </div>

      </section>

      <!-- Filters & Tabs Row -->
      <div class="episup-card clubs-filter-bar">
        <div class="search-input-wrap">
          <mat-icon class="search-icon">search</mat-icon>
          <input 
            type="text" 
            [(ngModel)]="searchQuery" 
            (input)="applyFilters()" 
            placeholder="Search clubs by name, mission, or interest tags (e.g., AI, Debating, Solar)..."
            aria-label="Search clubs"
          />
        </div>

        <div class="filter-actions-right">
          <div class="select-wrapper">
            <select [(ngModel)]="selectedCategory" (change)="applyFilters()" aria-label="Select Category">
              <option value="">All Categories</option>
              <option value="technology">Technology</option>
              <option value="academic">Academic</option>
              <option value="arts">Arts & Culture</option>
              <option value="service">Community Service</option>
              <option value="sports">Sports & Recreation</option>
            </select>
            <mat-icon class="caret">expand_more</mat-icon>
          </div>

          <div class="tab-pills-group">
            <button class="tab-btn" [class.active]="activeTab === 'all'" (click)="setTab('all')">All Clubs</button>
            <button class="tab-btn" [class.active]="activeTab === 'public'" (click)="setTab('public')">Public</button>
            <button class="tab-btn" [class.active]="activeTab === 'my'" (click)="setTab('my')">My Clubs ({{ joinedCount() }})</button>
          </div>
        </div>
      </div>

      <!-- Sorting Info Line -->
      <div class="sort-info-bar">
        <span class="info-left">Showing {{ filteredClubs().length }} {{ filteredClubs().length === 1 ? 'club' : 'clubs' }}, most members first</span>
      </div>

      <!-- 6 Club Cards Grid (3 columns x 2 rows) -->
      <div class="clubs-grid">
        <div class="episup-card club-card" *ngFor="let club of filteredClubs()">
          
          <!-- Image Banner & Floating Avatar -->
          <div class="card-cover">
            <img [src]="club.coverImageUrl" [alt]="club.name" (error)="$any($event.target).remove()" />
            
            <div class="cover-top-badge">
              <span class="privacy-badge" [ngClass]="club.requiresApproval ? 'badge-approval' : 'badge-public'">
                <span class="dot"></span>
                <span>{{ club.requiresApproval ? 'Approval Required' : 'Public' }}</span>
              </span>
            </div>

            <!-- Floating Club Crest / Logo -->
            <div class="floating-club-badge">
              <mat-icon *ngIf="club.category === 'technology'">memory</mat-icon>
              <mat-icon *ngIf="club.category === 'academic'">record_voice_over</mat-icon>
              <mat-icon *ngIf="club.category === 'arts'">photo_camera</mat-icon>
              <mat-icon *ngIf="club.category === 'service'">volunteer_activism</mat-icon>
              <mat-icon *ngIf="club.category === 'sports'">rowing</mat-icon>
            </div>
          </div>

          <!-- Body -->
          <div class="card-body">
            <div class="meta-tag-line">
              <span class="cat-label">{{ getCategoryLabel(club) }}</span>
              <span class="founded-label" *ngIf="club.foundedYear"> · Founded {{ club.foundedYear }}</span>
            </div>

            <h3 class="club-title">
              <a [routerLink]="['/clubs', club.id]">{{ club.name }}</a>
            </h3>

            <p class="club-desc">
              {{ club.shortDescription || club.description }}
            </p>

            <div class="tags-row">
              <span class="club-tag" *ngFor="let t of club.tags">{{ t }}</span>
            </div>

            <!-- Info Rows -->
            <div class="info-grid">
              <div class="info-cell">
                <mat-icon>group</mat-icon>
                <span>{{ club.memberCount }} {{ club.memberCount === 1 ? 'member' : 'members' }}</span>
              </div>
              <div class="info-cell" *ngIf="club.meetingTime">
                <mat-icon>schedule</mat-icon>
                <span>{{ club.meetingTime }}</span>
              </div>
            </div>

            <div class="location-row" *ngIf="club.location">
              <mat-icon>place</mat-icon>
              <span>{{ club.location }}</span>
            </div>

            <!-- Action Button: every state below is the server's, so it survives a reload -->
            <div class="card-btn-footer">
              <!-- Listed only to its creator and admins until approved; nobody can join it yet. -->
              <a *ngIf="club.approvalStatus !== 'approved'" class="btn-ghost w-full" [routerLink]="['/clubs', club.id]" data-testid="club-review-status">
                <mat-icon>{{ club.approvalStatus === 'pending' ? 'hourglass_top' : 'block' }}</mat-icon>
                <span>{{ club.approvalStatus === 'pending' ? 'Awaiting approval' : 'Not approved' }}</span>
              </a>

              <ng-container *ngIf="club.approvalStatus === 'approved'">
                <button *ngIf="club.isJoined" class="btn-joined w-full" [routerLink]="['/clubs', club.id]">
                  <mat-icon>check_circle</mat-icon>
                  <span>Joined (Member)</span>
                </button>

                <button *ngIf="!club.isJoined && club.myMembershipStatus === 'pending'" class="btn-ghost w-full" disabled data-testid="pending-approval">
                  <mat-icon>hourglass_top</mat-icon>
                  <span>Pending approval</span>
                </button>

                <a *ngIf="!club.isJoined && club.myMembershipStatus === 'rejected'" class="btn-ghost w-full" [routerLink]="['/clubs', club.id]">
                  <mat-icon>block</mat-icon>
                  <span>Request declined</span>
                </a>

                <button *ngIf="!club.isJoined && !club.myMembershipStatus" class="btn-primary w-full" [disabled]="isJoining(club)" (click)="joinClub(club)" data-testid="join-button">
                  <mat-icon>{{ club.requiresApproval ? 'send' : 'add' }}</mat-icon>
                  <span>{{ club.requiresApproval ? (club.category === 'technology' ? 'Apply for Team' : 'Apply to Join') : 'Join club' }}</span>
                </button>
              </ng-container>
            </div>
          </div>

        </div>
      </div>

      <!-- Pagination -->
      <div class="pagination-footer">
        <div class="pag-left">
          <span class="range-info" data-testid="club-range">Showing {{ clubs().length }} of {{ totalClubs() ?? '—' }} clubs</span>
        </div>
      </div>

    </div>
  </div>
  `,
  styles: [`
  :host { display: block; }
  .clubs-page { padding-bottom: 36px; color: var(--ink); }
  .clubs-page a { text-decoration: none; }
  .clubs-page :is(a, button, input, select):focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }
  .clubs-page mat-icon { flex: none; }

  .page-header-row { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 28px; gap: 24px; }
  .page-header-row > div:first-child { min-width: 0; }
  .sub-breadcrumb { display: block; font-size: 13px; font-weight: 600; color: var(--mute); margin-bottom: 12px; }
  .page-title {
    font-family: var(--font-display); font-weight: 800; text-transform: uppercase; line-height: 0.86;
    font-size: clamp(48px, 7vw, 88px); margin: 0 0 16px; color: var(--ink); letter-spacing: 0;
  }
  .page-title em { font-style: normal; color: var(--hot); }
  .page-subtitle { font-size: 15px; color: var(--mute); max-width: 640px; margin: 0; line-height: 1.5; }
  .header-btn-group { display: flex; align-items: center; gap: 12px; flex-shrink: 0; }
  .header-btn-group button { min-height: 40px; }

  .kpi-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-bottom: 24px; }
  .kpi-card {
    background: var(--bg-card); border: 1px solid var(--line); border-radius: 12px; padding: 20px;
    display: flex; justify-content: space-between; align-items: flex-end; gap: 12px;
  }
  .kpi-label { display: block; font-size: 13px; font-weight: 500; color: var(--mute); margin-bottom: 8px; }
  .kpi-number { font-family: var(--font-display); font-size: 64px; font-weight: 800; color: var(--ink); line-height: 0.85; }
  .kpi-icon-pill {
    width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center;
    border: 1px solid var(--line); color: var(--hot);
  }
  .kpi-icon-pill mat-icon { font-size: 20px; width: 20px; height: 20px; }

  .clubs-filter-bar { padding: 12px 16px; margin-bottom: 16px; display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
  .search-input-wrap {
    display: flex; align-items: center; gap: 8px; background: var(--bg-page); border: 1px solid var(--line);
    border-radius: 8px; padding: 0 12px; min-height: 40px; flex: 1; min-width: 260px;
  }
  .search-input-wrap:focus-within { border-color: var(--hot); }
  .search-input-wrap .search-icon { font-size: 18px; width: 18px; height: 18px; color: var(--mute); }
  .search-input-wrap input { border: none; background: transparent; outline: none; font: inherit; font-size: 14px; color: var(--ink); width: 100%; min-height: 38px; }
  .search-input-wrap input::placeholder { color: var(--mute); opacity: 1; }
  .filter-actions-right { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .select-wrapper { position: relative; display: flex; align-items: center; }
  .select-wrapper select {
    appearance: none; color-scheme: dark; background: var(--bg-page); color: var(--ink); border: 1px solid var(--line);
    border-radius: 8px; padding: 0 34px 0 12px; min-height: 40px; font: inherit; font-size: 14px; cursor: pointer;
  }
  .select-wrapper select option { background: var(--bg-card); color: var(--ink); }
  .select-wrapper .caret { position: absolute; right: 8px; pointer-events: none; font-size: 18px; width: 18px; height: 18px; color: var(--mute); }
  .tab-pills-group { display: flex; border: 1px solid var(--line); border-radius: 8px; padding: 2px; gap: 2px; }
  .tab-btn {
    border: none; background: transparent; padding: 0 14px; min-height: 34px; border-radius: 6px; font: inherit;
    font-size: 14px; font-weight: 600; color: var(--mute); cursor: pointer; transition: color 0.2s ease, background-color 0.2s ease;
  }
  .tab-btn:hover { color: var(--ink); }
  .tab-btn.active { background: var(--burgundy); color: #fff; }

  .sort-info-bar { font-size: 14px; color: var(--mute); margin-bottom: 20px; }

  .clubs-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-bottom: 32px; }
  .club-card { display: flex; flex-direction: column; overflow: hidden; min-width: 0; }
  .card-cover { position: relative; height: 170px; background: var(--bg-page); isolation: isolate; }
  .card-cover img { position: absolute; inset: 0; z-index: -2; width: 100%; height: 100%; object-fit: cover; }
  .card-cover::before { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(180deg, rgba(18, 11, 13, 0.15) 20%, rgba(18, 11, 13, 0.92)); }
  .cover-top-badge { position: absolute; top: 12px; right: 12px; }
  .privacy-badge {
    display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 6px; font-size: 12px; font-weight: 600;
    background: rgba(18, 11, 13, 0.78); border: 1.5px solid var(--hot); color: var(--ink);
  }
  .privacy-badge .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--hot); }
  .privacy-badge.badge-public .dot { background: var(--ink); }
  .privacy-badge.badge-public { border-color: var(--line); }
  .floating-club-badge {
    position: absolute; bottom: 12px; left: 16px; width: 40px; height: 40px; border-radius: 8px; background: var(--burgundy);
    color: #fff; display: flex; align-items: center; justify-content: center;
  }
  .floating-club-badge mat-icon { font-size: 22px; width: 22px; height: 22px; }

  .card-body { padding: 16px; display: flex; flex-direction: column; flex: 1; }
  .meta-tag-line { font-size: 13px; font-weight: 600; color: var(--hot); margin-bottom: 6px; }
  .founded-label { color: var(--mute); font-weight: 500; margin-left: 4px; }
  .club-title { font-size: 20px; font-weight: 700; margin: 0 0 8px; line-height: 1.2; }
  .club-title a { color: var(--ink); text-decoration: underline; text-decoration-color: transparent; text-underline-offset: 3px; transition: text-decoration-color 0.2s ease; }
  .club-title a:hover { text-decoration-color: var(--hot); }
  .club-desc {
    font-size: 14px; line-height: 1.5; color: var(--mute); margin: 0 0 12px;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .tags-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
  .club-tag { border: 1px solid var(--line); color: var(--mute); font-size: 12px; padding: 2px 8px; border-radius: 4px; }
  .info-grid { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-top: auto; margin-bottom: 6px; font-size: 13px; color: var(--mute); }
  .info-cell, .location-row { display: flex; align-items: center; gap: 6px; }
  .info-grid mat-icon, .location-row mat-icon { font-size: 16px; width: 16px; height: 16px; color: var(--mute); }
  .location-row { font-size: 13px; color: var(--mute); margin-bottom: 14px; }
  .card-btn-footer .w-full { width: 100%; justify-content: center; min-height: 40px; }
  .card-btn-footer a.w-full { display: inline-flex; align-items: center; gap: 6px; }
  .btn-joined {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px; background: transparent; color: var(--ink);
    border: 1.5px solid var(--hot); padding: 0 14px; border-radius: 8px; font: inherit; font-size: 14px; font-weight: 600;
    cursor: pointer; transition: background-color 0.2s ease, color 0.2s ease;
  }
  .btn-joined mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--hot); }
  .btn-joined:hover { background: rgba(255, 74, 99, 0.12); }

  .pagination-footer { border-top: 1px solid var(--line); padding-top: 20px; font-size: 14px; color: var(--mute); }

  @media (max-width: 1000px) {
    .clubs-grid { grid-template-columns: repeat(2, 1fr); }
    .page-header-row { flex-direction: column; align-items: flex-start; }
  }
  @media (max-width: 640px) {
    .clubs-grid { grid-template-columns: 1fr; }
    .kpi-grid { grid-template-columns: 1fr; }
    .page-title { font-size: 48px; }
    .kpi-number { font-size: 52px; }
    .header-btn-group { flex-wrap: wrap; }
    .search-input-wrap { min-width: 0; flex-basis: 100%; }
    .filter-actions-right { width: 100%; }
    .tab-pills-group { width: 100%; overflow-x: auto; }
    .tab-btn { flex: 1; white-space: nowrap; padding: 0 10px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .tab-btn, .btn-joined, .club-title a { transition: none; }
  }
  `]
})
export class ClubsComponent implements OnInit {
  private clubService = inject(ClubService);
  auth = inject(AuthService);

  clubs = signal<Club[]>([]);
  searchQuery = '';
  selectedCategory = '';
  activeTab: 'all' | 'public' | 'my' = 'all';

  loadError = signal<string | null>(null);
  /** Server-reported club total; `null` until the first successful load. */
  totalClubs = signal<number | null>(null);
  joinedCount = computed(() => this.clubs().filter(c => c.isJoined).length);
  totalMembers = computed(() => this.clubs().reduce((sum, c) => sum + c.memberCount, 0));
  /** False when the server paged the list, so the member sum covers only the clubs fetched. */
  allListed = computed(() => this.clubs().length === this.totalClubs());

  async ngOnInit() {
    await this.load();
  }

  async load(): Promise<void> {
    // The stat tiles are the server's figures; show a placeholder, not a stale number, while (re)loading.
    this.totalClubs.set(null);
    try {
      const res = await this.clubService.getClubs({ sortBy: 'members', sortOrder: 'desc' });
      this.clubs.set(res.data);
      this.totalClubs.set(res.total);
      this.loadError.set(null);
    } catch (err) {
      this.loadError.set(apiErrorMessage(err, 'The server could not be reached.'));
    }
    // The grid renders filteredClubs, so it must be seeded here; without this
    // the page loads clubs but shows an empty list.
    this.applyFilters();
  }

  filteredClubs = signal<Club[]>([]);

  applyFilters(): void {
    let list = this.clubs();
    if (this.searchQuery.trim()) {
      const q = this.searchQuery.toLowerCase();
      list = list.filter(c => 
        c.name.toLowerCase().includes(q) || 
        c.description.toLowerCase().includes(q) ||
        c.tags.some(t => t.toLowerCase().includes(q))
      );
    }
    if (this.selectedCategory) {
      list = list.filter(c => c.category === this.selectedCategory);
    }
    if (this.activeTab === 'public') {
      list = list.filter(c => !c.requiresApproval);
    } else if (this.activeTab === 'my') {
      list = list.filter(c => c.isJoined);
    }
    this.filteredClubs.set(list);
  }

  setTab(tab: 'all' | 'public' | 'my'): void {
    this.activeTab = tab;
    this.applyFilters();
  }

  clearFilters(): void {
    this.searchQuery = '';
    this.selectedCategory = '';
    this.activeTab = 'all';
    this.applyFilters();
  }

  getCategoryLabel(club: Club): string {
    if (club.category === 'technology') return 'Technology';
    if (club.category === 'academic') return 'Academic';
    if (club.category === 'arts') return 'Arts & culture';
    if (club.category === 'service') return 'Community service';
    if (club.category === 'sports') return 'Sports & recreation';
    return club.category.charAt(0).toUpperCase() + club.category.slice(1);
  }

  private toast = inject(ToastService);

  /** Clubs with a request in flight, so a second click cannot send a second join. */
  private joining = signal<ReadonlySet<string>>(new Set());

  isJoining(club: Club): boolean {
    return this.joining().has(club.id);
  }

  async joinClub(club: Club): Promise<void> {
    if (this.isJoining(club)) return;
    this.joining.update(s => new Set(s).add(club.id));
    try {
      const membership = await this.clubService.joinClub(club.id);
      // `isJoined`, `myMembershipStatus` and `memberCount` are the server's; take the copy the service refreshed.
      const fresh = this.clubService.clubs().find(c => c.id === club.id);
      if (fresh) this.clubs.update(list => list.map(c => (c.id === fresh.id ? fresh : c)));
      this.applyFilters();
      if (membership.status === 'pending') {
        this.toast.info('Request sent', `Your request to join ${club.name} is pending approval.`);
      } else {
        this.toast.success('Membership Enrolled', `You have joined ${club.name}.`);
      }
    } catch (err) {
      this.toast.error('Could not join club', apiErrorMessage(err, 'Joining failed. Please try again.'));
    } finally {
      this.joining.update(s => {
        const next = new Set(s);
        next.delete(club.id);
        return next;
      });
    }
  }
}
