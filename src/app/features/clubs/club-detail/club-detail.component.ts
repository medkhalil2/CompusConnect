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
      <img *ngIf="c.coverImageUrl" [src]="c.coverImageUrl" [alt]="c.name" class="club-cover-img" (error)="$any($event.target).remove()" />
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
              <span class="badge-tag badge-dark">{{ c.isPublic ? 'Public organization' : 'Private organization' }}</span>
              <span class="badge-tag badge-neutral" *ngIf="c.foundedYear">Est. {{ c.foundedYear }}</span>
              <span class="badge-tag badge-blue">{{ c.category | titlecase }}</span>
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
                  <span>{{ c.requiresApproval ? 'Apply to Join' : 'Join club' }}</span>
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
              <span class="stat-lbl">Community</span>
              <strong>{{ c.memberCount }} Active Members</strong>
            </div>
          </div>

          <div class="quick-stat-item" *ngIf="c.facultySponsor">
            <mat-icon>account_balance</mat-icon>
            <div>
              <span class="stat-lbl">Faculty sponsor</span>
              <strong>{{ c.facultySponsor }}</strong>
            </div>
          </div>

          <div class="quick-stat-item" *ngIf="c.meetingTime">
            <mat-icon>schedule</mat-icon>
            <div>
              <span class="stat-lbl">Weekly sessions</span>
              <strong>{{ c.meetingTime }}</strong>
            </div>
          </div>

          <div class="quick-stat-item">
            <mat-icon>badge</mat-icon>
            <div>
              <span class="stat-lbl">President</span>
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
                <h2 class="block-title">About our society</h2>
              </div>
            </div>

            <p class="about-text">
              {{ c.description }}
            </p>

            <ng-container *ngIf="c.researchFocusAreas?.length">
              <h4 class="subhead-mono">Core research focus areas</h4>
              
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

          <!-- Upcoming club activities -->
          <div class="episup-card detail-block">
            <div class="block-header">
              <div class="title-with-icon">
                <mat-icon class="text-crimson">event</mat-icon>
                <h2 class="block-title">Upcoming club activities</h2>
              </div>
              <a routerLink="/calendar" class="action-link">Full semester calendar</a>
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

          <!-- Recent projects &amp; publications -->
          <div class="episup-card detail-block" *ngIf="c.publications?.length">
            <div class="block-header">
              <div class="title-with-icon">
                <mat-icon class="text-crimson">science</mat-icon>
                <h2 class="block-title">Recent projects &amp; publications</h2>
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
                <h2 class="block-title">Society in action</h2>
              </div>
            </div>

            <div class="gallery-grid">
              <img *ngFor="let photo of c.photos" [src]="photo" alt="Society in action" class="gallery-img" (error)="$any($event.target).remove()" />
            </div>
          </div>

        </div>

        <!-- Right Column: Board, Logistics, Connect (35%) -->
        <div class="club-right-col">

          <!-- Membership requests: officers, presidents and admins decide them -->
          <div class="episup-card sidebar-card" *ngIf="canReview()" data-testid="pending-requests">
            <h3 class="sidebar-title">Membership requests</h3>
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
              <h3 class="sidebar-title">Executive board</h3>
            </div>

            <div class="board-members-list">
              <div class="board-item" *ngFor="let m of c.executiveBoard">
                <img [src]="m.avatarUrl" [alt]="m.name" class="board-avatar" (error)="$any($event.target).remove()" />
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
            <h3 class="sidebar-title">Meeting logistics</h3>
            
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
  :host { display: block; }
  .club-detail-page { padding-bottom: 48px; color: var(--ink); }
  .club-detail-page :is(a, button):focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }
  .club-detail-page a { text-decoration: none; }
  .club-detail-page mat-icon { flex: none; }

  .club-cover-container { position: relative; height: 280px; background: var(--bg-card); isolation: isolate; overflow: hidden; }
  .club-cover-container .club-cover-img { position: absolute; inset: 0; z-index: -2; width: 100%; height: 100%; object-fit: cover; }
  .club-cover-container::before {
    content: ''; position: absolute; inset: 0; z-index: -1;
    background: linear-gradient(180deg, rgba(18, 11, 13, 0.15) 20%, rgba(18, 11, 13, 0.92));
  }
  .cover-actions-top { position: absolute; top: 16px; right: 24px; display: flex; gap: 10px; }
  .cover-glass-btn {
    display: inline-flex; align-items: center; gap: 6px; min-height: 36px; background: rgba(18, 11, 13, 0.78);
    border: 1.5px solid var(--hot); color: var(--ink); padding: 0 14px; border-radius: 8px; font: inherit;
    font-size: 14px; font-weight: 600; cursor: pointer; transition: background-color 0.2s ease;
  }
  .cover-glass-btn mat-icon { font-size: 16px; width: 16px; height: 16px; }
  .cover-glass-btn:hover { background: rgba(18, 11, 13, 0.95); }

  .club-page-body { position: relative; margin-top: -72px; }

  .club-header-card { padding: 24px 28px; margin-bottom: 20px; }
  .header-card-main { display: flex; align-items: flex-start; gap: 20px; margin-bottom: 20px; }
  .crest-avatar-box {
    min-width: 72px; height: 72px; padding: 0 12px; white-space: nowrap; border-radius: 12px; background: var(--burgundy); color: #fff;
    display: flex; align-items: center; justify-content: center; font-family: var(--font-display);
    font-weight: 800; font-size: 26px; flex-shrink: 0;
  }
  .header-title-col { flex: 1; min-width: 0; }
  .tag-row { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
  .club-detail-page .badge-tag {
    background: transparent; border: 1px solid var(--line); color: var(--mute); font-size: 12px; font-weight: 600;
    padding: 3px 10px; border-radius: 6px; text-transform: none; letter-spacing: 0; line-height: 1.4; font-family: inherit;
  }
  .club-detail-page .badge-tag.badge-blue { border-color: var(--hot); color: var(--ink); }
  .club-detail-page .badge-tag.badge-crimson { border: 0; border-left: 3px solid var(--hot); border-radius: 2px; color: var(--ink); background: rgba(246, 238, 236, 0.06); }
  .club-hero-title {
    font-family: var(--font-display); font-weight: 800; text-transform: uppercase; line-height: 0.86;
    font-size: clamp(44px, 6vw, 76px); margin: 0 0 12px; color: var(--ink); letter-spacing: 0; overflow-wrap: anywhere;
  }
  .club-hero-subtitle { font-size: 15px; color: var(--mute); margin: 0; line-height: 1.5; max-width: 62ch; }

  .header-action-col { display: flex; flex-direction: column; align-items: stretch; gap: 8px; flex-shrink: 0; min-width: 180px; }
  .header-action-col :is(button, a) { min-height: 40px; justify-content: center; }
  .header-action-col a.btn-ghost { display: inline-flex; align-items: center; gap: 6px; }
  .btn-joined {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px; background: transparent; color: var(--ink);
    border: 1.5px solid var(--hot); padding: 0 16px; border-radius: 8px; font: inherit; font-weight: 600; font-size: 14px;
  }
  .btn-joined:disabled { opacity: 1; cursor: default; }
  .btn-joined mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--hot); }

  .club-quick-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; border-top: 1px solid var(--line); padding-top: 18px; }
  .quick-stat-item { display: flex; align-items: center; gap: 12px; min-width: 0; }
  .quick-stat-item mat-icon { font-size: 22px; width: 22px; height: 22px; color: var(--hot); }
  .quick-stat-item .stat-lbl { display: block; font-size: 12px; font-weight: 500; color: var(--mute); }
  .quick-stat-item strong { font-size: 15px; font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }

  .club-content-grid { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 24px; align-items: start; }

  .detail-block { padding: 24px; margin-bottom: 24px; }
  .block-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
  .title-with-icon { display: flex; align-items: center; gap: 8px; }
  .block-title { font-size: 20px; font-weight: 700; line-height: 1.25; margin: 0; color: var(--ink); }
  .about-text { font-size: 15px; line-height: 1.6; color: var(--mute); margin: 0 0 20px; }
  .subhead-mono { font-size: 13px; font-weight: 600; color: var(--hot); margin: 0 0 12px; }

  .research-focus-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; margin-bottom: 20px; }
  .focus-card { background: var(--bg-page); border: 1px solid var(--line); border-radius: 8px; padding: 14px; }
  .focus-top { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
  .focus-top mat-icon { font-size: 18px; width: 18px; height: 18px; }
  .focus-top strong { font-size: 14px; color: var(--ink); }
  .focus-card p { font-size: 14px; color: var(--mute); margin: 0; line-height: 1.45; }

  .club-activities-list { display: flex; flex-direction: column; gap: 16px; }
  .activity-box { border: 1px solid var(--line); border-radius: 12px; padding: 16px; background: var(--bg-page); }
  .activity-top { margin-bottom: 8px; }
  .activity-title { font-size: 18px; font-weight: 600; line-height: 1.25; margin: 0 0 6px; color: var(--ink); }
  .activity-desc { font-size: 14px; color: var(--mute); margin: 0 0 12px; line-height: 1.5; }
  .activity-footer { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--line); padding-top: 12px; flex-wrap: wrap; gap: 10px; }
  .act-info { display: flex; align-items: center; gap: 6px; font-size: 14px; color: var(--mute); }
  .act-info mat-icon { font-size: 16px; width: 16px; height: 16px; }
  .act-btn-row { display: flex; align-items: center; gap: 10px; }
  .act-btn-row a { min-height: 34px; display: inline-flex; align-items: center; }

  .projects-list { display: flex; flex-direction: column; gap: 12px; }
  .project-item { display: flex; align-items: center; gap: 14px; padding: 12px; background: var(--bg-page); border: 1px solid var(--line); border-radius: 8px; }
  .proj-icon-box { width: 36px; height: 36px; border-radius: 8px; border: 1px solid var(--line); color: var(--hot); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .proj-icon-box mat-icon { font-size: 20px; width: 20px; height: 20px; }
  .proj-info { flex: 1; min-width: 0; }
  .proj-title-line { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 2px; }
  .proj-title { font-size: 15px; color: var(--ink); }
  .proj-badges { display: flex; gap: 4px; flex-wrap: wrap; }
  .proj-pill { font-size: 12px; border: 1px solid var(--line); color: var(--mute); padding: 1px 8px; border-radius: 4px; }
  .proj-desc { font-size: 14px; color: var(--mute); margin: 0; }

  .gallery-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .gallery-img { width: 100%; height: 100px; object-fit: cover; border-radius: 8px; }

  .club-right-col { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
  .sidebar-card { padding: 20px; }
  .sidebar-header { display: flex; justify-content: space-between; align-items: center; }
  .sidebar-title { font-size: 18px; font-weight: 600; margin: 0 0 14px; color: var(--ink); }

  .board-members-list { display: flex; flex-direction: column; gap: 12px; }
  .board-item { display: flex; align-items: center; gap: 12px; }
  .board-avatar { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; background: var(--bg-page); }
  .board-info { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  .board-name { font-size: 15px; color: var(--ink); }
  .board-role { font-size: 13px; color: var(--hot); font-weight: 600; }
  .board-sub { font-size: 13px; color: var(--mute); }

  .logistics-box { display: flex; flex-direction: column; gap: 12px; }
  .log-item { display: flex; gap: 10px; align-items: flex-start; }
  .log-item mat-icon { font-size: 20px; width: 20px; height: 20px; }
  .log-item strong { display: block; font-size: 15px; font-weight: 500; color: var(--ink); }

  .connect-links-list { display: flex; flex-direction: column; gap: 8px; }
  .connect-link {
    display: flex; align-items: center; gap: 8px; padding: 0 12px; min-height: 40px; border-radius: 8px; font-size: 14px;
    color: var(--ink); background: transparent; border: 1px solid var(--line); overflow-wrap: anywhere;
    transition: border-color 0.2s ease, color 0.2s ease;
  }
  .connect-link mat-icon { font-size: 16px; width: 16px; height: 16px; color: var(--mute); }
  .connect-link .ext-icon { margin-left: auto; }
  .connect-link:hover { border-color: var(--hot); color: var(--hot); }

  .action-link { font-size: 14px; color: var(--ink); font-weight: 600; text-decoration: underline !important; text-underline-offset: 3px; text-decoration-color: var(--hot) !important; }
  .action-link:hover { color: var(--hot); }

  .text-crimson, .text-blue, .text-purple { color: var(--hot); }

  .state-card { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; margin-top: 24px; }
  .state-card .about-text { margin: 0; }
  .membership-error { max-width: 260px; margin: 0; font-size: 14px; color: var(--error); }

  .review-banner { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 20px; }
  .review-banner strong { display: block; font-size: 16px; color: var(--ink); margin-bottom: 4px; }
  .review-banner p { font-size: 14px; color: var(--mute); margin: 0 0 4px; line-height: 1.5; }

  .panel-note { font-size: 14px; color: var(--mute); margin: 0 0 8px; }
  .people-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
  .person-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
  .person-info { display: flex; flex-direction: column; min-width: 0; }
  .person-info strong { font-size: 15px; color: var(--ink); overflow-wrap: anywhere; }
  .person-info span { font-size: 13px; color: var(--mute); }
  .person-actions { display: flex; gap: 6px; flex-shrink: 0; }
  .person-actions button { min-height: 34px; }

  @media (max-width: 1000px) {
    .club-content-grid { grid-template-columns: minmax(0, 1fr); }
    .club-quick-stats { grid-template-columns: repeat(2, 1fr); }
  }
  @media (max-width: 850px) {
    .header-card-main { flex-direction: column; }
    .header-action-col { align-self: stretch; }
  }
  @media (max-width: 640px) {
    .club-cover-container { height: 200px; }
    .club-page-body { margin-top: -48px; }
    .club-header-card { padding: 20px 16px; }
    .detail-block { padding: 20px 16px; }
    .club-quick-stats { grid-template-columns: 1fr; }
    .research-focus-grid { grid-template-columns: 1fr; }
    .gallery-grid { grid-template-columns: repeat(2, 1fr); }
    .club-hero-title { font-size: 44px; }
    .cover-actions-top { right: 16px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .cover-glass-btn, .connect-link { transition: none; }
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
