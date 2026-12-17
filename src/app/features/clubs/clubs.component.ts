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
          <span class="sub-breadcrumb">EPISUP STUDENT ENGAGEMENT DIVISION • REGISTERED STUDENT ORGANIZATIONS (RSO)</span>
          <h1 class="page-title">Student Organizations & Clubs</h1>
          <p class="page-subtitle">
            Connect with active student clubs across academic, cultural, athletic, and creative fields. Engage in peer leadership, hands-on labs, and collaborative campus initiatives.
          </p>
        </div>
        <div class="header-btn-group">
          <button class="btn-ghost" (click)="clearFilters()">
            <mat-icon>refresh</mat-icon>
            <span>Clear Filters</span>
          </button>
          <button class="btn-primary" routerLink="/clubs/new">
            <mat-icon>add</mat-icon>
            <span>Start a Club</span>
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
            <span class="kpi-label">ACTIVE CHAPTERS</span>
            <span class="kpi-number" data-testid="kpi-chapters">{{ totalClubs() ?? '—' }}</span>
          </div>
          <div class="kpi-icon-pill blue">
            <mat-icon>groups</mat-icon>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-content">
            <span class="kpi-label">{{ allListed() ? 'TOTAL MEMBERS' : 'MEMBERS (LISTED CLUBS)' }}</span>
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
            <img [src]="club.coverImageUrl" [alt]="club.name" />
            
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
              <span class="founded-label" *ngIf="club.foundedYear">• Founded {{ club.foundedYear }}</span>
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
                <span>{{ club.memberCount }} members</span>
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
                  <span>{{ club.requiresApproval ? (club.category === 'technology' ? 'Apply for Team' : 'Apply to Join') : '+ Join Club' }}</span>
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
  .clubs-page {
    padding-bottom: 36px;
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
    max-width: 760px;
    margin: 0;
    line-height: 1.5;
  }

  .header-btn-group {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-shrink: 0;
  }

  /* 4 Top KPI Cards */
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;
    margin-bottom: 24px;

    @media (max-width: 992px) {
      grid-template-columns: repeat(2, 1fr);
    }
    @media (max-width: 550px) {
      grid-template-columns: 1fr;
    }
  }

  .kpi-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 18px 20px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .kpi-label {
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    font-weight: 700;
    color: var(--neutral-500);
    letter-spacing: 0.04em;
    display: block;
    margin-bottom: 4px;
  }

  .kpi-number {
    font-family: var(--font-headline);
    font-size: 1.875rem;
    font-weight: 800;
    color: var(--secondary);
    line-height: 1;
  }

  .kpi-icon-pill {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;

    mat-icon { font-size: 20px; width: 20px; height: 20px; }

    &.blue { background: #eff6ff; color: #2563eb; }
    &.purple { background: #f5f3ff; color: #7c3aed; }
    &.cyan { background: #ecfeff; color: #0891b2; }
    &.coral { background: #fff1f2; color: #e11d48; }
  }

  /* Filter Toolbar */
  .clubs-filter-bar {
    padding: 12px 18px;
    margin-bottom: 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }

  .search-input-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 8px 12px;
    flex: 1;
    min-width: 320px;

    .search-icon { font-size: 18px; color: #94a3b8; }

    input {
      border: none;
      background: transparent;
      outline: none;
      font-size: 0.85rem;
      width: 100%;
    }
  }

  .filter-actions-right {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .select-wrapper {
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
      cursor: pointer;
      outline: none;
    }

    .caret {
      position: absolute;
      right: 8px;
      pointer-events: none;
      font-size: 16px;
      color: #64748b;
    }
  }

  .tab-pills-group {
    display: flex;
    background: #f1f5f9;
    border-radius: 8px;
    padding: 2px;
  }

  .tab-btn {
    border: none;
    background: transparent;
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 0.775rem;
    font-weight: 600;
    color: #64748b;
    cursor: pointer;

    &.active {
      background: #ffffff;
      color: var(--secondary);
      box-shadow: 0 1px 2px rgba(0,0,0,0.06);
    }
  }

  /* Sort Info Bar */
  .sort-info-bar {
    display: flex;
    justify-content: space-between;
    font-size: 0.75rem;
    font-family: var(--font-mono);
    color: var(--neutral-500);
    margin-bottom: 20px;
  }

  /* Clubs Grid */
  .clubs-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 20px;
    margin-bottom: 32px;

    @media (max-width: 1024px) {
      grid-template-columns: repeat(2, 1fr);
    }
    @media (max-width: 640px) {
      grid-template-columns: 1fr;
    }
  }

  .club-card {
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .card-cover {
    position: relative;
    height: 140px;
    background: #0f172a;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .cover-top-badge {
      position: absolute;
      top: 10px;
      right: 10px;
    }

    .privacy-badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 8px;
      border-radius: 20px;
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      font-weight: 600;

      .dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
      }

      &.badge-public {
        background: rgba(16, 185, 129, 0.9);
        color: #ffffff;
        .dot { background: #ffffff; }
      }
      &.badge-approval {
        background: rgba(245, 158, 11, 0.9);
        color: #ffffff;
        .dot { background: #ffffff; }
      }
    }

    .floating-club-badge {
      position: absolute;
      bottom: -16px;
      left: 16px;
      width: 38px;
      height: 38px;
      border-radius: 8px;
      background: var(--primary);
      color: #ffffff;
      border: 2px solid #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 6px rgba(0,0,0,0.1);

      mat-icon { font-size: 20px; }
    }
  }

  .card-body {
    padding: 24px 16px 16px;
    display: flex;
    flex-direction: column;
    flex: 1;
  }

  .meta-tag-line {
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    font-weight: 700;
    color: var(--neutral-500);
    margin-bottom: 6px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .club-title {
    font-size: 1rem;
    font-weight: 700;
    margin: 0 0 6px 0;
    line-height: 1.35;

    a {
      color: var(--secondary);
      text-decoration: none;
      &:hover { color: var(--primary); }
    }
  }

  .club-desc {
    font-size: 0.775rem;
    line-height: 1.45;
    color: var(--neutral-600);
    margin: 0 0 10px 0;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .tags-row {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-bottom: 14px;
  }

  .club-tag {
    background: #f1f5f9;
    color: #475569;
    font-family: var(--font-mono);
    font-size: 0.675rem;
    padding: 2px 7px;
    border-radius: 4px;
  }

  .info-grid {
    display: flex;
    justify-content: space-between;
    margin-top: auto;
    margin-bottom: 6px;
    font-size: 0.725rem;
    color: var(--neutral-600);

    .info-cell {
      display: flex;
      align-items: center;
      gap: 4px;
      mat-icon { font-size: 14px; width: 14px; height: 14px; color: #94a3b8; }
    }
  }

  .location-row {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.725rem;
    color: var(--neutral-500);
    margin-bottom: 14px;

    mat-icon { font-size: 14px; width: 14px; height: 14px; }
  }

  .card-btn-footer {
    .w-full { width: 100%; }
  }

  .btn-joined {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    background: #eff6ff;
    color: #1d4ed8;
    border: 1px solid #bfdbfe;
    padding: 8px 14px;
    border-radius: 8px;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    text-decoration: none;

    mat-icon { font-size: 16px; }

    &:hover { background: #dbeafe; }
  }

  /* Pagination */
  .pagination-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-top: 1px solid #e2e8f0;
    padding-top: 20px;
    font-size: 0.8rem;
    color: var(--neutral-600);
    flex-wrap: wrap;
    gap: 16px;
  }

  .pag-left {
    display: flex;
    align-items: center;
    gap: 10px;

    select {
      border: 1px solid #e2e8f0;
      background: #ffffff;
      border-radius: 6px;
      padding: 3px 8px;
      font-size: 0.8rem;
    }
  }

  .pag-right {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .pag-btn {
    border: 1px solid #e2e8f0;
    background: #ffffff;
    min-width: 32px;
    height: 32px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-mono);
    font-size: 0.8rem;
    cursor: pointer;

    &.active {
      background: var(--primary);
      color: #ffffff;
      border-color: var(--primary);
    }
  }

  .pag-dots {
    padding: 0 4px;
    color: var(--neutral-400);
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
    if (club.category === 'technology') return 'TECHNOLOGY';
    if (club.category === 'academic') return 'ACADEMIC';
    if (club.category === 'arts') return 'ARTS & CULTURE';
    if (club.category === 'service') return 'COMMUNITY SERVICE';
    if (club.category === 'sports') return 'SPORTS & RECREATION';
    return club.category.toUpperCase();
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
