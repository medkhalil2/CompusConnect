import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ClubService } from '../../../core/services/club.service';
import { EventService } from '../../../core/services/event.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/api/error-message';
import { Club, ClubMember, Event, MembershipStatus } from '../../../core/models';

/** The social link fields the club form collects, with the icon each is shown under. */
const SOCIAL_ICONS: Record<string, string> = {
  website: 'language',
  discord: 'forum',
  instagram: 'photo_camera',
  linkedin: 'work',
};

export interface SocialLink {
  key: string;
  icon: string;
  url: string;
  label: string;
}

@Component({
  selector: 'app-club-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatIconModule,
  ],
  template: `
  <div class="club-detail-page" *ngIf="view() === 'loading'">
    <div class="page-container club-page-body">
      <div class="episup-card detail-block" role="status">Loading club…</div>
    </div>
  </div>

  <div class="club-detail-page" *ngIf="view() === 'notFound'">
    <div class="page-container club-page-body">
      <div class="episup-card detail-block state-card" role="alert" data-testid="club-not-found">
        <h1 class="block-title">Club not found</h1>
        <p class="about-text">This club does not exist or is no longer available.</p>
        <a routerLink="/clubs" class="btn-primary">Back to clubs</a>
      </div>
    </div>
  </div>

  <div class="club-detail-page" *ngIf="view() === 'error'">
    <div class="page-container club-page-body">
      <div class="episup-card detail-block state-card" role="alert" data-testid="club-load-error">
        <h1 class="block-title">Could not load this club</h1>
        <p class="about-text">{{ loadError() }}</p>
        <button class="btn-primary" (click)="retry()">Try again</button>
      </div>
    </div>
  </div>

  <div class="club-detail-page" *ngIf="view() === 'ready' && club() as c">
    
    <!-- Top Full Cover Hero -->
    <div class="club-cover-container">
      <img *ngIf="c.coverImageUrl" [src]="c.coverImageUrl" [alt]="c.name" class="club-cover-img" />
      <div class="cover-actions-top">
        <button class="cover-glass-btn" (click)="shareClub()">
          <mat-icon>share</mat-icon>
          <span>Share</span>
        </button>
      </div>
    </div>

    <div class="page-container club-page-body">
      
      <!-- Floating Club Header Card -->
      <div class="episup-card club-header-card">
        <div class="header-card-main">
          
          <div class="crest-avatar-box">
            <span class="crest-code">{{ c.code || c.name.slice(0, 2).toUpperCase() }}</span>
          </div>

          <div class="header-title-col">
            <div class="tag-row">
              <span class="badge-tag badge-dark">{{ c.isPublic ? 'PUBLIC ORGANIZATION' : 'PRIVATE ORGANIZATION' }}</span>
              <span class="badge-tag badge-neutral" *ngIf="c.foundedYear">EST. {{ c.foundedYear }}</span>
              <span class="badge-tag badge-blue">{{ c.category.toUpperCase() }}</span>
            </div>

            <h1 class="club-hero-title">{{ c.name }}</h1>
            <p class="club-hero-subtitle">{{ c.shortDescription || c.description }}</p>
          </div>

          <div class="header-action-col">
            <!-- Nobody joins a club an admin has not approved; its creator sees the review banner instead. -->
            <ng-container *ngIf="c.approvalStatus === 'approved'" [ngSwitch]="membership()">
              <ng-container *ngSwitchCase="'active'">
                <button class="btn-joined" disabled>
                  <mat-icon>check_circle</mat-icon>
                  <span>Joined ({{ roleName(c.myRole) }})</span>
                </button>
                <button class="btn-ghost" [disabled]="busy()" (click)="leave()" data-testid="leave-button">
                  <mat-icon>logout</mat-icon>
                  <span>Leave club</span>
                </button>
              </ng-container>
              <ng-container *ngSwitchCase="'pending'">
                <button class="btn-ghost" disabled data-testid="pending-approval">
                  <mat-icon>hourglass_top</mat-icon>
                  <span>Pending approval</span>
                </button>
                <button class="btn-ghost" [disabled]="busy()" (click)="leave()" data-testid="withdraw-button">
                  <mat-icon>undo</mat-icon>
                  <span>Withdraw request</span>
                </button>
              </ng-container>
              <ng-container *ngSwitchCase="'rejected'">
                <span class="badge-tag badge-neutral" data-testid="request-declined">Your request was declined</span>
                <button class="btn-ghost" [disabled]="busy()" (click)="leave()" data-testid="clear-request-button">
                  <mat-icon>delete_outline</mat-icon>
                  <span>Clear request</span>
                </button>
              </ng-container>
              <ng-container *ngSwitchDefault>
                <button class="btn-primary" [disabled]="busy()" (click)="joinClub()" data-testid="join-button">
                  <mat-icon>{{ c.requiresApproval ? 'send' : 'add' }}</mat-icon>
                  <span>{{ c.requiresApproval ? 'Apply to Join' : '+ Join Club' }}</span>
                </button>
              </ng-container>
            </ng-container>
            <a class="btn-ghost" *ngIf="canEdit()" [routerLink]="['/clubs', c.id, 'edit']" data-testid="edit-club">
              <mat-icon>edit</mat-icon>
              <span>Edit club</span>
            </a>
            <p class="membership-error" *ngIf="membershipError()" role="alert" data-testid="membership-error">{{ membershipError() }}</p>
          </div>
        </div>

        <!-- Quick Stat Bar -->
        <div class="club-quick-stats">
          <div class="quick-stat-item">
            <mat-icon>groups</mat-icon>
            <div>
              <span class="stat-lbl">COMMUNITY</span>
              <strong>{{ c.memberCount }} Active Members</strong>
            </div>
          </div>

          <div class="quick-stat-item" *ngIf="c.facultySponsor">
            <mat-icon>account_balance</mat-icon>
            <div>
              <span class="stat-lbl">FACULTY SPONSOR</span>
              <strong>{{ c.facultySponsor }}</strong>
            </div>
          </div>

          <div class="quick-stat-item" *ngIf="c.meetingTime">
            <mat-icon>schedule</mat-icon>
            <div>
              <span class="stat-lbl">WEEKLY SESSIONS</span>
              <strong>{{ c.meetingTime }}</strong>
            </div>
          </div>

          <div class="quick-stat-item">
            <mat-icon>badge</mat-icon>
            <div>
              <span class="stat-lbl">PRESIDENT</span>
              <strong>{{ c.presidentName }}</strong>
            </div>
          </div>
        </div>
      </div>

      <div class="episup-card detail-block review-banner" *ngIf="c.approvalStatus === 'pending'" role="status" data-testid="club-pending-review">
        <mat-icon class="text-blue">hourglass_top</mat-icon>
        <div>
          <strong>Awaiting approval</strong>
          <p>An administrator has not reviewed this club yet. Until it is approved, only its creator and administrators can see it, and nobody can join.</p>
        </div>
      </div>

      <div class="episup-card detail-block review-banner" *ngIf="c.approvalStatus === 'rejected'" role="alert" data-testid="club-rejected">
        <mat-icon class="text-crimson">block</mat-icon>
        <div>
          <strong>Not approved</strong>
          <p *ngIf="c.rejectionReason">Reason given: {{ c.rejectionReason }}</p>
          <p>{{ canEdit() ? 'Edit the club to resubmit it for review.' : 'Its creator can edit the club to resubmit it for review.' }}</p>
        </div>
      </div>

      <!-- Main 2-Column Grid -->
      <div class="club-content-grid">
        
        <!-- Left Column: About, Research Areas, Upcoming, Projects, Gallery (65%) -->
        <div class="club-left-col">
          
          <!-- About Section -->
          <div class="episup-card detail-block">
            <div class="block-header">
              <div class="title-with-icon">
                <mat-icon class="text-crimson">info</mat-icon>
                <h2 class="block-title">About Our Society</h2>
              </div>
            </div>

            <p class="about-text">
              {{ c.description }}
            </p>

            <ng-container *ngIf="c.researchFocusAreas?.length">
              <h4 class="subhead-mono">CORE RESEARCH FOCUS AREAS</h4>
              
              <div class="research-focus-grid">
                <div class="focus-card" *ngFor="let area of c.researchFocusAreas">
                  <div class="focus-top">
                    <mat-icon class="text-crimson">{{ area.icon }}</mat-icon>
                    <strong>{{ area.title }}</strong>
                  </div>
                  <p>{{ area.desc }}</p>
                </div>
              </div>
            </ng-container>
          </div>

          <!-- Upcoming Club Activities -->
          <div class="episup-card detail-block">
            <div class="block-header">
              <div class="title-with-icon">
                <mat-icon class="text-crimson">event</mat-icon>
                <h2 class="block-title">Upcoming Club Activities</h2>
              </div>
              <a routerLink="/calendar" class="action-link">Full Semester Calendar →</a>
            </div>

            <p class="about-text" *ngIf="eventsError()" role="alert" data-testid="club-events-error">{{ eventsError() }}</p>
            <p class="about-text" *ngIf="!eventsError() && events().length === 0" data-testid="club-no-events">No upcoming activities are scheduled.</p>

            <div class="club-activities-list">
              <div class="activity-box" *ngFor="let ev of events()">
                <div class="activity-top">
                  <span class="badge-tag badge-crimson">{{ ev.startDate | date:'EEE, MMM d • h:mm a' }} - {{ ev.endDate | date:'h:mm a' }}</span>
                </div>
                <h3 class="activity-title">{{ ev.title }}</h3>
                <p class="activity-desc">{{ ev.shortDescription || ev.description }}</p>
                <div class="activity-footer">
                  <div class="act-info">
                    <mat-icon>place</mat-icon>
                    <span>{{ ev.location }}</span>
                  </div>
                  <div class="act-btn-row">
                    <a class="btn-outlined btn-sm" [routerLink]="['/events', ev.id]">View event</a>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Recent Projects & Publications -->
          <div class="episup-card detail-block" *ngIf="c.publications?.length">
            <div class="block-header">
              <div class="title-with-icon">
                <mat-icon class="text-crimson">science</mat-icon>
                <h2 class="block-title">Recent Projects & Publications</h2>
              </div>
            </div>

            <div class="projects-list">
              <div class="project-item" *ngFor="let proj of c.publications">
                <div class="proj-icon-box">
                  <mat-icon>{{ proj.icon }}</mat-icon>
                </div>
                <div class="proj-info">
                  <div class="proj-title-line">
                    <strong class="proj-title">{{ proj.title }}</strong>
                    <div class="proj-badges">
                      <span class="proj-pill" *ngFor="let b of proj.badges">{{ b }}</span>
                    </div>
                  </div>
                  <p class="proj-desc">{{ proj.desc }}</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Society in Action Photo Gallery -->
          <div class="episup-card detail-block" *ngIf="c.photos?.length">
            <div class="block-header">
              <div class="title-with-icon">
                <mat-icon class="text-crimson">collections</mat-icon>
                <h2 class="block-title">Society in Action</h2>
              </div>
            </div>

            <div class="gallery-grid">
              <img *ngFor="let photo of c.photos" [src]="photo" alt="Society in Action" class="gallery-img" />
            </div>
          </div>

        </div>

        <!-- Right Column: Board, Logistics, Connect (35%) -->
        <div class="club-right-col">

          <!-- Membership requests: officers, presidents and admins decide them -->
          <div class="episup-card sidebar-card" *ngIf="canReview()" data-testid="pending-requests">
            <h3 class="sidebar-title">Membership Requests</h3>
            <p class="panel-note" *ngIf="pendingError()" role="alert">{{ pendingError() }}</p>
            <p class="panel-note" *ngIf="!pendingError() && pending().length === 0">No requests are waiting.</p>
            <ul class="people-list">
              <li class="person-row" *ngFor="let m of pending()">
                <div class="person-info">
                  <strong>{{ m.userName }}</strong>
                  <span>Requested {{ m.joinedAt | date:'mediumDate' }}</span>
                </div>
                <div class="person-actions">
                  <button class="btn-primary btn-sm" [disabled]="deciding().has(m.id)" (click)="decide(m, true)" [attr.aria-label]="'Approve ' + m.userName">Approve</button>
                  <button class="btn-ghost btn-sm" [disabled]="deciding().has(m.id)" (click)="decide(m, false)" [attr.aria-label]="'Decline ' + m.userName">Decline</button>
                </div>
              </li>
            </ul>
          </div>

          <!-- Member list: the server shows it to members and admins -->
          <div class="episup-card sidebar-card" *ngIf="canSeeMembers()" data-testid="member-list">
            <h3 class="sidebar-title">Members</h3>
            <p class="panel-note" *ngIf="membersError()" role="alert">{{ membersError() }}</p>
            <ul class="people-list">
              <li class="person-row" *ngFor="let m of members()">
                <div class="person-info">
                  <strong>{{ m.userName }}</strong>
                  <span>{{ roleName(m.role) }}</span>
                </div>
              </li>
            </ul>
          </div>
          
          <!-- Executive Board -->
          <div class="episup-card sidebar-card" *ngIf="c.executiveBoard?.length">
            <div class="sidebar-header">
              <h3 class="sidebar-title">Executive Board</h3>
            </div>

            <div class="board-members-list">
              <div class="board-item" *ngFor="let m of c.executiveBoard">
                <img [src]="m.avatarUrl" [alt]="m.name" class="board-avatar" />
                <div class="board-info">
                  <strong class="board-name">{{ m.name }}</strong>
                  <span class="board-role">{{ m.role }}</span>
                  <span class="board-sub">{{ m.yearMajor }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Meeting Logistics -->
          <div class="episup-card sidebar-card" *ngIf="c.location || c.meetingTime">
            <h3 class="sidebar-title">Meeting Logistics</h3>
            
            <div class="logistics-box">
              <div class="log-item" *ngIf="c.location">
                <mat-icon class="text-crimson">place</mat-icon>
                <div>
                  <strong>{{ c.location }}</strong>
                </div>
              </div>

              <div class="log-item" *ngIf="c.meetingTime">
                <mat-icon class="text-blue">schedule</mat-icon>
                <div>
                  <strong>{{ c.meetingTime }}</strong>
                </div>
              </div>
            </div>
          </div>

          <!-- Connect & Repos -->
          <div class="episup-card sidebar-card" *ngIf="socialLinks().length">
            <h3 class="sidebar-title">Connect</h3>
            
            <div class="connect-links-list">
              <a *ngFor="let link of socialLinks()" [href]="link.url" target="_blank" rel="noopener noreferrer" class="connect-link">
                <mat-icon>{{ link.icon }}</mat-icon>
                <span>{{ link.label }}</span>
                <mat-icon class="ext-icon">open_in_new</mat-icon>
              </a>
            </div>
          </div>

        </div>

      </div>

    </div>
  </div>
  `,
  styles: [`
  .club-detail-page {
    padding-bottom: 48px;
  }

  .club-cover-container {
    position: relative;
    height: 260px;
    background: #0f172a;

    .club-cover-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0.85;
    }

    .cover-actions-top {
      position: absolute;
      top: 16px;
      right: 24px;
      display: flex;
      gap: 10px;
    }

    .cover-glass-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(8px);
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: #ffffff;
      padding: 6px 14px;
      border-radius: 20px;
      font-size: 0.775rem;
      font-weight: 600;
      cursor: pointer;

      mat-icon { font-size: 16px; width: 16px; height: 16px; }

      &:hover { background: rgba(15, 23, 42, 0.85); }
    }
  }

  .club-page-body {
    position: relative;
    margin-top: -60px;
  }

  /* Floating Header Card */
  .club-header-card {
    padding: 24px 28px;
    margin-bottom: 20px;
    background: #ffffff;
  }

  .header-card-main {
    display: flex;
    align-items: flex-start;
    gap: 20px;
    margin-bottom: 20px;

    @media (max-width: 850px) {
      flex-direction: column;
    }
  }

  .crest-avatar-box {
    width: 68px;
    height: 68px;
    border-radius: 12px;
    background: #fdf2f4;
    border: 2px solid var(--primary);
    color: var(--primary);
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-headline);
    font-weight: 800;
    font-size: 1.125rem;
    flex-shrink: 0;
  }

  .header-title-col {
    flex: 1;

    .tag-row {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-bottom: 8px;
    }

    .club-hero-title {
      font-size: 1.75rem;
      font-weight: 800;
      margin: 0 0 6px 0;
      letter-spacing: -0.02em;
    }

    .club-hero-subtitle {
      font-size: 0.875rem;
      color: var(--neutral-600);
      margin: 0;
      line-height: 1.5;
    }
  }

  .header-action-col {
    display: flex;
    flex-direction: column;
    gap: 8px;
    flex-shrink: 0;

    .btn-joined {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
      padding: 9px 16px;
      border-radius: 8px;
      font-weight: 600;
      font-size: 0.85rem;
      cursor: pointer;

      mat-icon { font-size: 18px; width: 18px; height: 18px; }
      .caret { margin-left: 4px; font-size: 16px; }
    }
  }

  .club-quick-stats {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
    border-top: 1px solid #f1f5f9;
    padding-top: 16px;

    @media (max-width: 800px) {
      grid-template-columns: repeat(2, 1fr);
    }
    @media (max-width: 500px) {
      grid-template-columns: 1fr;
    }
  }

  .quick-stat-item {
    display: flex;
    align-items: center;
    gap: 10px;

    mat-icon { font-size: 22px; color: #94a3b8; }

    .stat-lbl {
      font-family: var(--font-mono);
      font-size: 0.65rem;
      font-weight: 700;
      color: var(--neutral-400);
      display: block;
    }
    strong {
      font-size: 0.8125rem;
      color: var(--secondary);
    }
  }

  /* Tabs Nav */
  .club-tabs-nav {
    display: flex;
    border-bottom: 1px solid #e2e8f0;
    margin-bottom: 24px;
    gap: 8px;
    overflow-x: auto;
  }

  .tab-item {
    background: transparent;
    border: none;
    padding: 10px 16px;
    font-family: var(--font-body);
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--neutral-600);
    border-bottom: 2px solid transparent;
    cursor: pointer;
    white-space: nowrap;

    &.active {
      color: var(--primary);
      font-weight: 600;
      border-bottom-color: var(--primary);
    }
  }

  /* 2-Column Grid */
  .club-content-grid {
    display: grid;
    grid-template-columns: 1fr 380px;
    gap: 24px;
    align-items: start;

    @media (max-width: 1024px) {
      grid-template-columns: 1fr;
    }
  }

  /* Blocks */
  .detail-block {
    padding: 24px;
    margin-bottom: 24px;
  }

  .block-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;
  }

  .title-with-icon {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .block-title {
    font-size: 1.125rem;
    font-weight: 700;
    margin: 0;
  }

  .about-text {
    font-size: 0.875rem;
    line-height: 1.6;
    color: var(--neutral-700);
    margin-bottom: 20px;
  }

  .subhead-mono {
    font-family: var(--font-mono);
    font-size: 0.725rem;
    color: var(--neutral-500);
    letter-spacing: 0.05em;
    margin: 0 0 12px 0;
  }

  .research-focus-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 14px;
    margin-bottom: 20px;

    @media (max-width: 600px) {
      grid-template-columns: 1fr;
    }
  }

  .focus-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 14px;

    .focus-top {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 4px;

      mat-icon { font-size: 18px; width: 18px; height: 18px; }
      strong { font-size: 0.8125rem; color: var(--secondary); }
    }

    p {
      font-size: 0.75rem;
      color: var(--neutral-600);
      margin: 0;
      line-height: 1.4;
    }
  }

  .retention-banner {
    display: flex;
    align-items: center;
    gap: 16px;
    background: #fdf2f4;
    border: 1px solid #f5b3bf;
    border-radius: 10px;
    padding: 14px 18px;

    .retention-donut {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: var(--primary);
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: var(--font-headline);
      font-weight: 800;
      font-size: 0.875rem;
      flex-shrink: 0;
    }

    .retention-text {
      flex: 1;
      strong { display: block; font-size: 0.85rem; color: var(--secondary); }
      p { font-size: 0.75rem; color: var(--neutral-600); margin: 0; }
    }
  }

  /* Activities */
  .club-activities-list {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .activity-box {
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 16px;

    .activity-top { margin-bottom: 6px; }

    .activity-title {
      font-size: 0.9375rem;
      font-weight: 700;
      margin: 0 0 6px 0;
      color: var(--secondary);
    }

    .activity-desc {
      font-size: 0.775rem;
      color: var(--neutral-600);
      margin: 0 0 12px 0;
      line-height: 1.4;
    }

    .activity-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 1px solid #f1f5f9;
      padding-top: 10px;
      flex-wrap: wrap;
      gap: 10px;
    }

    .act-info {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 0.75rem;
      color: var(--neutral-600);
      mat-icon { font-size: 16px; width: 16px; height: 16px; color: #94a3b8; }
    }

    .act-btn-row {
      display: flex;
      align-items: center;
      gap: 10px;

      .text-link-sm { font-size: 0.75rem; color: var(--primary); font-weight: 600; text-decoration: none; }
      .limited-text { font-size: 0.725rem; color: var(--neutral-500); }
    }
  }

  /* Projects */
  .projects-list {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .project-item {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 12px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;

    .proj-icon-box {
      width: 36px;
      height: 36px;
      border-radius: 8px;
      background: #eff6ff;
      color: #2563eb;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      mat-icon { font-size: 20px; }
    }

    .proj-info {
      flex: 1;
    }

    .proj-title-line {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 2px;
    }

    .proj-title { font-size: 0.8125rem; color: var(--secondary); }

    .proj-badges { display: flex; gap: 4px; }
    .proj-pill {
      font-family: var(--font-mono);
      font-size: 0.65rem;
      background: #e2e8f0;
      color: #334155;
      padding: 1px 6px;
      border-radius: 4px;
    }

    .proj-desc {
      font-size: 0.725rem;
      color: var(--neutral-600);
      margin: 0;
    }
  }

  /* Gallery */
  .gallery-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;

    @media (max-width: 600px) {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  .gallery-img {
    width: 100%;
    height: 90px;
    object-fit: cover;
    border-radius: 6px;
  }

  /* Sidebar */
  .club-right-col {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .sidebar-card {
    padding: 20px;
  }

  .sidebar-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;
  }

  .sidebar-title {
    font-size: 0.9375rem;
    font-weight: 700;
    margin: 0 0 14px 0;
  }

  .board-members-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .board-item {
    display: flex;
    align-items: center;
    gap: 10px;

    .board-avatar {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      object-fit: cover;
    }

    .board-info {
      flex: 1;
      display: flex;
      flex-direction: column;

      .board-name { font-size: 0.8125rem; color: var(--secondary); }
      .board-role { font-family: var(--font-mono); font-size: 0.6875rem; color: var(--primary); font-weight: 600; }
      .board-sub { font-size: 0.7rem; color: var(--neutral-500); }
    }

    .btn-mail-icon {
      border: none;
      background: transparent;
      color: #94a3b8;
      cursor: pointer;
      padding: 4px;
      &:hover { color: var(--secondary); }
    }
  }

  .logistics-box {
    display: flex;
    flex-direction: column;
    gap: 12px;

    .log-item {
      display: flex;
      gap: 10px;
      mat-icon { font-size: 20px; flex-shrink: 0; }
      strong { display: block; font-size: 0.8125rem; color: var(--secondary); margin-bottom: 2px; }
      p { font-size: 0.75rem; color: var(--neutral-600); margin: 0 0 4px 0; }
    }
  }

  .connect-links-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .connect-link {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border-radius: 6px;
    font-size: 0.775rem;
    color: var(--secondary);
    text-decoration: none;
    background: #f8fafc;
    border: 1px solid #e2e8f0;

    mat-icon { font-size: 16px; width: 16px; height: 16px; color: #64748b; }
    .ext-icon { margin-left: auto; font-size: 14px; }

    &:hover { background: #f1f5f9; color: var(--primary); }
  }

  .sponsor-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;

    .sponsor-top {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 6px;
      .sponsor-label { font-family: var(--font-mono); font-size: 0.65rem; font-weight: 700; color: var(--primary); }
    }
    .sponsor-name { font-size: 0.875rem; color: var(--secondary); margin-bottom: 4px; display: block; }
    .sponsor-desc { font-size: 0.75rem; color: var(--neutral-600); line-height: 1.45; margin: 0 0 10px 0; }
    .sponsor-footer { display: flex; justify-content: space-between; font-size: 0.725rem; color: var(--neutral-500); }
  }

  .action-link {
    font-size: 0.75rem;
    color: var(--primary);
    font-weight: 600;
    text-decoration: none;
    &:hover { text-decoration: underline; }
  }

  .text-crimson { color: var(--primary); }
  .text-blue { color: #2563eb; }
  .text-purple { color: #7e22ce; }

  .state-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .membership-error {
    max-width: 260px;
    margin: 0;
    font-size: 0.775rem;
    color: var(--primary);
  }

  .review-banner {
    display: flex;
    align-items: flex-start;
    gap: 12px;

    strong { display: block; font-size: 0.9375rem; color: var(--secondary); margin-bottom: 4px; }
    p { font-size: 0.8125rem; color: var(--neutral-700); margin: 0 0 4px 0; line-height: 1.5; }
  }

  .panel-note {
    font-size: 0.8125rem;
    color: var(--neutral-600);
    margin: 0 0 8px 0;
  }

  .people-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .person-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;

    .person-info {
      display: flex;
      flex-direction: column;
      strong { font-size: 0.8125rem; color: var(--secondary); }
      span { font-size: 0.7rem; color: var(--neutral-500); }
    }

    .person-actions { display: flex; gap: 6px; flex-shrink: 0; }
  }
  `]
})
export class ClubDetailComponent implements OnInit {
  private clubService = inject(ClubService);
  private eventService = inject(EventService);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);
  auth = inject(AuthService);

  club = signal<Club | null>(null);
  /** `notFound` is a real answer from the server (or a route with no id); `error` is any other failure. */
  view = signal<'loading' | 'ready' | 'notFound' | 'error'>('loading');
  loadError = signal('');
  events = signal<Event[]>([]);
  eventsError = signal('');
  /** True while a join, leave or withdrawal is in flight, so a second click cannot send a second request. */
  busy = signal(false);
  /** Why the last join, leave or withdrawal failed, shown beside the buttons (e.g. a sole president leaving). */
  membershipError = signal('');
  socialLinks = signal<SocialLink[]>([]);

  /** Requests awaiting a decision, for officers, presidents and admins. */
  pending = signal<ClubMember[]>([]);
  pendingError = signal('');
  /** Active members, which the server shows to members and admins. */
  members = signal<ClubMember[]>([]);
  membersError = signal('');
  /** Requests with a decision in flight. */
  deciding = signal<ReadonlySet<string>>(new Set());

  /** The viewer's membership as the server reports it, so a pending request is still shown after a reload. */
  membership = computed((): MembershipStatus | null => {
    const c = this.club();
    if (!c) return null;
    return c.isJoined ? 'active' : (c.myMembershipStatus ?? null);
  });
  canEdit = computed(() => {
    const c = this.club();
    return !!c && this.auth.canEditClub(c);
  });
  canReview = computed(() => {
    const c = this.club();
    return !!c && c.approvalStatus === 'approved' && this.auth.canManageClub(c.id);
  });
  canSeeMembers = computed(() => !!this.club() && (this.membership() === 'active' || this.auth.isAdmin()));

  private clubId: string | null = null;

  async ngOnInit(): Promise<void> {
    this.clubId = this.route.snapshot.paramMap.get('id');
    await this.load();
  }

  retry(): Promise<void> {
    this.view.set('loading');
    return this.load();
  }

  private async load(): Promise<void> {
    if (!this.clubId) {
      this.view.set('notFound');
      return;
    }
    try {
      const c = await this.clubService.getClub(this.clubId);
      if (!c) {
        this.club.set(null);
        this.view.set('notFound');
        return;
      }
      this.club.set(c);
      this.socialLinks.set(toSocialLinks(c));
      this.view.set('ready');
    } catch (err) {
      this.loadError.set(apiErrorMessage(err, 'The server could not be reached. Please try again.'));
      this.view.set('error');
      return;
    }
    await this.loadMembership();
    try {
      const upcoming = (await this.eventService.getClubEvents(this.clubId)).filter(e => e.status === 'published' && e.endDate.getTime() >= Date.now());
      this.events.set(upcoming.sort((a, b) => a.startDate.getTime() - b.startDate.getTime()));
      this.eventsError.set('');
    } catch (err) {
      this.eventsError.set(apiErrorMessage(err, 'Could not load this club\'s events.'));
    }
  }

  /** The approval queue and the member list, each for those the server shows it to. */
  async loadMembership(): Promise<void> {
    const c = this.club();
    if (!c) return;
    await Promise.all([
      this.canReview() ? this.loadPending(c.id) : this.pending.set([]),
      this.canSeeMembers() ? this.loadMembers(c.id) : this.members.set([]),
    ]);
  }

  private async loadPending(clubId: string): Promise<void> {
    try {
      this.pending.set(await this.clubService.getPendingMembers(clubId));
      this.pendingError.set('');
    } catch (err) {
      this.pendingError.set(apiErrorMessage(err, 'Could not load membership requests.'));
    }
  }

  private async loadMembers(clubId: string): Promise<void> {
    try {
      this.members.set(await this.clubService.getClubMembers(clubId));
      this.membersError.set('');
    } catch (err) {
      this.membersError.set(apiErrorMessage(err, 'Could not load the member list.'));
    }
  }

  /** Membership actions re-read the club in the service; show that server copy (`isJoined`, counts, status). */
  private adoptServerCopy(clubId: string): void {
    const fresh = this.clubService.clubs().find(x => x.id === clubId);
    if (fresh) this.club.set(fresh);
  }

  roleName(role: ClubMember['role'] | undefined): string {
    return role === 'president' ? 'President' : role === 'officer' ? 'Officer' : 'Member';
  }

  async joinClub(): Promise<void> {
    const c = this.club();
    if (!c || this.busy()) return;
    this.busy.set(true);
    this.membershipError.set('');
    try {
      const membership = await this.clubService.joinClub(c.id);
      this.adoptServerCopy(c.id);
      if (membership.status === 'pending') {
        this.toast.info('Request sent', `Your request to join ${c.name} is pending approval.`);
      } else {
        this.toast.success('Membership Enrolled', `You have joined ${c.name}.`);
      }
      await this.loadMembership();
    } catch (err) {
      this.toast.error('Could not join club', apiErrorMessage(err, 'Joining failed. Please try again.'));
    } finally {
      this.busy.set(false);
    }
  }

  /** Leave as a member, withdraw a pending request, or clear a declined one: the server removes the row in each case. */
  async leave(): Promise<void> {
    const c = this.club();
    const status = this.membership();
    if (!c || !status || this.busy()) return;
    this.busy.set(true);
    this.membershipError.set('');
    try {
      await this.clubService.leaveClub(c.id);
      this.adoptServerCopy(c.id);
      if (status === 'active') this.toast.success('Left club', `You are no longer a member of ${c.name}.`);
      else if (status === 'pending') this.toast.success('Request withdrawn', `Your request to join ${c.name} was withdrawn.`);
      else this.toast.success('Request cleared', `You can apply to join ${c.name} again.`);
      await this.loadMembership();
    } catch (err) {
      // A sole president is refused (409 SOLE_PRESIDENT); the server's explanation stays on the page, not only in a toast.
      const message = apiErrorMessage(err, 'Please try again.');
      this.membershipError.set(message);
      this.toast.error(status === 'active' ? 'Could not leave club' : 'Could not withdraw request', message);
    } finally {
      this.busy.set(false);
    }
  }

  /** Approve or decline one request. The count shown afterwards is the server's, from the service's re-read. */
  async decide(request: ClubMember, approve: boolean): Promise<void> {
    const c = this.club();
    if (!c || this.deciding().has(request.id)) return;
    this.deciding.update(s => new Set(s).add(request.id));
    try {
      if (approve) await this.clubService.approveMember(c.id, request.id);
      else await this.clubService.rejectMember(c.id, request.id);
      this.pending.update(list => list.filter(m => m.id !== request.id));
      this.adoptServerCopy(c.id);
      if (approve) {
        this.toast.success('Member approved', `${request.userName} is now a member of ${c.name}.`);
        if (this.canSeeMembers()) await this.loadMembers(c.id);
      } else {
        this.toast.success('Request declined', `${request.userName}'s request to join ${c.name} was declined.`);
      }
    } catch (err) {
      this.toast.error(approve ? 'Could not approve' : 'Could not decline', apiErrorMessage(err, 'Please try again.'));
      // Another officer may have decided it already; show the queue as it now stands.
      await this.loadPending(c.id);
    } finally {
      this.deciding.update(s => {
        const next = new Set(s);
        next.delete(request.id);
        return next;
      });
    }
  }

  async shareClub(): Promise<void> {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(window.location.href);
      this.toast.success('Link Copied', 'Club link copied to clipboard.');
    } catch {
      this.toast.error('Could not copy link', 'Copy the address from your browser instead.');
    }
  }
}

function toSocialLinks(club: Club): SocialLink[] {
  const links = club.socialLinks ?? {};
  return Object.entries(SOCIAL_ICONS).flatMap(([key, icon]) => {
    const value = links[key as keyof typeof links]?.trim();
    if (!value) return [];
    // The form takes Instagram as "@handle" and LinkedIn as a company slug; the other two are URLs.
    const url = /^https?:\/\//i.test(value)
      ? value
      : key === 'instagram'
        ? `https://www.instagram.com/${value.replace(/^@/, '')}`
        : key === 'linkedin'
          ? `https://www.linkedin.com/company/${value}`
          : null;
    return url ? [{ key, icon, url, label: value.replace(/^https?:\/\//i, '').replace(/\/$/, '') }] : [];
  });
}
