import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ClubService } from '../../../core/services/club.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { Club } from '../../../core/models';

@Component({
  selector: 'app-club-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatIconModule,
  ],
  template: `
  <div class="club-detail-page" *ngIf="club()">
    
    <!-- Top Full Cover Hero -->
    <div class="club-cover-container">
      <img [src]="club()?.coverImageUrl" [alt]="club()?.name" class="club-cover-img" />
      <div class="cover-actions-top">
        <button class="cover-glass-btn">
          <mat-icon>star_border</mat-icon>
          <span>Featuring Society</span>
        </button>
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
            <span class="crest-code">{{ club()?.code || 'C-4148' }}</span>
          </div>

          <div class="header-title-col">
            <div class="tag-row">
              <span class="badge-tag badge-dark">PUBLIC ORGANIZATION</span>
              <span class="badge-tag badge-neutral">EST. {{ club()?.foundedYear || 2018 }}</span>
              <span class="badge-tag badge-blue">ACADEMIC & RESEARCH AFFILIATE</span>
            </div>

            <h1 class="club-hero-title">{{ club()?.name }}</h1>
            <p class="club-hero-subtitle">{{ club()?.description }}</p>
          </div>

          <div class="header-action-col">
            <button class="btn-joined">
              <mat-icon>check_circle</mat-icon>
              <span>Joined (Member)</span>
              <mat-icon class="caret">expand_more</mat-icon>
            </button>
            <button class="btn-primary" (click)="inviteStudent()">
              <mat-icon>person_add</mat-icon>
              <span>+ Invite Student</span>
            </button>
          </div>
        </div>

        <!-- Quick Stat Bar -->
        <div class="club-quick-stats">
          <div class="quick-stat-item">
            <mat-icon>groups</mat-icon>
            <div>
              <span class="stat-lbl">COMMUNITY</span>
              <strong>{{ club()?.memberCount }} Active Members</strong>
            </div>
          </div>

          <div class="quick-stat-item">
            <mat-icon>account_balance</mat-icon>
            <div>
              <span class="stat-lbl">FACULTY SPONSOR</span>
              <strong>{{ club()?.facultySponsor || 'Prof. Alan Turing Hall' }}</strong>
            </div>
          </div>

          <div class="quick-stat-item">
            <mat-icon>schedule</mat-icon>
            <div>
              <span class="stat-lbl">WEEKLY SESSIONS</span>
              <strong>{{ club()?.meetingTime || 'Wednesdays 6:00 PM' }}</strong>
            </div>
          </div>

          <div class="quick-stat-item">
            <mat-icon>badge</mat-icon>
            <div>
              <span class="stat-lbl">PRESIDENT</span>
              <strong>{{ club()?.presidentName || 'Elena Rostova' }}</strong>
            </div>
          </div>
        </div>
      </div>

      <!-- Navigation Tabs -->
      <div class="club-tabs-nav">
        <button class="tab-item active">Overview & About</button>
        <button class="tab-item">Events & Workshops (2)</button>
        <button class="tab-item">Announcements (4)</button>
        <button class="tab-item">Leadership & Members</button>
        <button class="tab-item">Charter & Bylaws</button>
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
              <span class="badge-tag badge-neutral">DEPT. OF COMPUTER SCIENCE</span>
            </div>

            <p class="about-text">
              {{ club()?.description }}
            </p>

            <h4 class="subhead-mono">CORE RESEARCH FOCUS AREAS</h4>
            
            <div class="research-focus-grid">
              <div class="focus-card" *ngFor="let area of focusAreas">
                <div class="focus-top">
                  <mat-icon class="text-crimson">{{ area.icon }}</mat-icon>
                  <strong>{{ area.title }}</strong>
                </div>
                <p>{{ area.desc }}</p>
              </div>
            </div>

            <!-- Retention Metric Banner -->
            <div class="retention-banner">
              <div class="retention-donut">
                <span>88%</span>
              </div>
              <div class="retention-text">
                <strong>88% Active Project Retention</strong>
                <p>16 funded student research repositories currently deployed across 3 departments.</p>
              </div>
              <a href="javascript:void(0)" class="action-link">View Annual Report →</a>
            </div>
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

            <div class="club-activities-list">
              <!-- Activity 1 -->
              <div class="activity-box">
                <div class="activity-top">
                  <span class="badge-tag badge-crimson">THIS WEDNESDAY 6:00 PM - 7:45 PM</span>
                </div>
                <h3 class="activity-title">Weekly Paper Reading Group</h3>
                <p class="activity-desc">
                  Dissecting "DeepSeek-R1: Incentivizing Reasoning in LLMs via Reinforcement Learning". Led by Elena Rostova.
                </p>
                <div class="activity-footer">
                  <div class="act-info">
                    <mat-icon>place</mat-icon>
                    <span>Turing Hall, Seminar Room 304 • 54 RSVP'd • Pizza provided by ACM sponsor</span>
                  </div>
                  <div class="act-btn-row">
                    <button class="btn-primary btn-sm">RSVP'd Going</button>
                    <a href="javascript:void(0)" class="text-link-sm">PDF Pre-read</a>
                  </div>
                </div>
              </div>

              <!-- Activity 2 -->
              <div class="activity-box">
                <div class="activity-top">
                  <span class="badge-tag badge-blue">NEXT SATURDAY 10:00 AM - 4:00 PM</span>
                </div>
                <h3 class="activity-title">Spring Hackathon Preparation Bootcamp</h3>
                <p class="activity-desc">
                  Hands-on GPU compute access, team match-making for the Mid-Atlantic Collegiate AI Bowl, and mentor pitch clinic.
                </p>
                <div class="activity-footer">
                  <div class="act-info">
                    <mat-icon>place</mat-icon>
                    <span>Episup Center for Innovation, Lab B • Led by Marcus Vance (VP Eng) & Guest Mentors</span>
                  </div>
                  <div class="act-btn-row">
                    <button class="btn-outlined btn-sm">Save Seat</button>
                    <span class="limited-text">Limited: 18 spots left</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Recent Projects & Publications -->
          <div class="episup-card detail-block">
            <div class="block-header">
              <div class="title-with-icon">
                <mat-icon class="text-crimson">science</mat-icon>
                <h2 class="block-title">Recent Projects & Publications</h2>
              </div>
              <a href="javascript:void(0)" class="action-link">Explore GitHub Org →</a>
            </div>

            <div class="projects-list">
              <div class="project-item" *ngFor="let proj of publications">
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
                <button class="btn-secondary btn-sm">{{ proj.linkText }}</button>
              </div>
            </div>
          </div>

          <!-- Society in Action Photo Gallery -->
          <div class="episup-card detail-block">
            <div class="block-header">
              <div class="title-with-icon">
                <mat-icon class="text-crimson">collections</mat-icon>
                <h2 class="block-title">Society in Action</h2>
              </div>
              <span class="badge-tag badge-neutral">Fall & Spring 2024-25</span>
            </div>

            <div class="gallery-grid">
              <img *ngFor="let photo of galleryPhotos" [src]="photo" alt="Society in Action" class="gallery-img" />
            </div>
          </div>

        </div>

        <!-- Right Column: Board, Logistics, Connect, Sponsor (35%) -->
        <div class="club-right-col">
          
          <!-- Executive Board -->
          <div class="episup-card sidebar-card">
            <div class="sidebar-header">
              <h3 class="sidebar-title">Executive Board</h3>
              <span class="badge-tag badge-neutral">2024-2025</span>
            </div>

            <div class="board-members-list">
              <div class="board-item" *ngFor="let m of executiveBoard">
                <img [src]="m.avatarUrl" [alt]="m.name" class="board-avatar" />
                <div class="board-info">
                  <strong class="board-name">{{ m.name }}</strong>
                  <span class="board-role">{{ m.role }}</span>
                  <span class="board-sub">{{ m.yearMajor }}</span>
                </div>
                <button class="btn-mail-icon" aria-label="Email member">
                  <mat-icon>mail_outline</mat-icon>
                </button>
              </div>
            </div>
          </div>

          <!-- Meeting Logistics -->
          <div class="episup-card sidebar-card">
            <h3 class="sidebar-title">Meeting Logistics</h3>
            
            <div class="logistics-box">
              <div class="log-item">
                <mat-icon class="text-crimson">place</mat-icon>
                <div>
                  <strong>Turing Hall, Room 304</strong>
                  <p>3rd Floor North Wing, Alan Turing Center</p>
                  <span class="badge-tag badge-neutral">Campus Zone B</span>
                </div>
              </div>

              <div class="log-item">
                <mat-icon class="text-blue">headset_mic</mat-icon>
                <div>
                  <strong>Remote Voice Stream</strong>
                  <span class="badge-tag badge-purple">Focus Discord Stage</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Connect & Repos -->
          <div class="episup-card sidebar-card">
            <h3 class="sidebar-title">Connect & Repos</h3>
            
            <div class="connect-links-list">
              <a href="https://aiml.episup.edu" target="_blank" class="connect-link">
                <mat-icon>language</mat-icon>
                <span>aiml.episup.edu</span>
                <mat-icon class="ext-icon">open_in_new</mat-icon>
              </a>

              <a href="https://github.com" target="_blank" class="connect-link">
                <mat-icon>code</mat-icon>
                <span>github.com/episup-aiml</span>
                <mat-icon class="ext-icon">open_in_new</mat-icon>
              </a>

              <a href="https://discord.com" target="_blank" class="connect-link">
                <mat-icon>forum</mat-icon>
                <span>Episup AI Discord (420+ online)</span>
                <mat-icon class="ext-icon">open_in_new</mat-icon>
              </a>

              <a href="https://twitter.com" target="_blank" class="connect-link">
                <mat-icon>alternate_email</mat-icon>
                <span>&#64;episupaiml</span>
                <mat-icon class="ext-icon">open_in_new</mat-icon>
              </a>
            </div>
          </div>

          <!-- Institute Sponsorship Card -->
          <div class="episup-card sidebar-card sponsor-card">
            <div class="sponsor-top">
              <mat-icon class="text-crimson">verified</mat-icon>
              <span class="sponsor-label">INSTITUTIONAL VALIDATION</span>
            </div>
            <strong class="sponsor-name">Episup Institute for AI Research</strong>
            <p class="sponsor-desc">
              Chartered under the Episup University Student Government Association (SGA) with Tier-1 Academic Funding cleared through 2026.
            </p>
            <div class="sponsor-footer">
              <span>Primary Academic Org</span>
              <span class="badge-tag badge-neutral">ID: #ACAD-042</span>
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
  `]
})
export class ClubDetailComponent implements OnInit {
  private clubService = inject(ClubService);
  private route = inject(ActivatedRoute);
  auth = inject(AuthService);

  club = signal<Club | null>(null);

  focusAreas = [
    { title: 'Natural Language Processing', desc: 'Retrieval-augmented generation, parameter-efficient fine-tuning, and low-resource language representations.', icon: 'article' },
    { title: 'Autonomous Systems', desc: 'SLAM algorithms, sensory fusion for aerial rovers, and real-time obstacle avoidance telemetry.', icon: 'flight_takeoff' },
    { title: 'Computer Vision', desc: 'Multi-modal perception, semantic edge segmentation, and synthetic dataset generation pipelines.', icon: 'visibility' },
    { title: 'AI Safety & Ethics', desc: 'Mechanistic interpretability, bias evaluation frameworks, and algorithmic audit protocols.', icon: 'security' },
  ];

  publications = [
    { title: 'Autonomous Drone Navigation (Sim2Real)', badges: ['ROS 2', 'PyTorch'], desc: 'Visual-inertial odometry using lightweight quantized transformers on edge Jetson Orin boards. Published at Episup Undergrad Tech Review.', linkText: 'Demo Video', icon: 'flight' },
    { title: 'Campus Sentiment Bot & Dining Hall Predictor', badges: ['HuggingFace', 'FastAPI'], desc: 'Differential privacy NLP model synthesizing anonymous forum chatter to assess student well-being during midterm cycles.', linkText: 'Live App', icon: 'chat' },
    { title: 'Histopathology Cellular Segmenter', badges: ['ResNet-TransUNet'], desc: 'Joint collaboration with Episup Medical Center to label micro-tumor boundaries with self-supervised loss functions.', linkText: 'Repository', icon: 'biotech' },
  ];

  galleryPhotos = [
    'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=500',
    'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=500',
    'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=500',
    'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=500',
  ];

  executiveBoard = [
    { name: 'Elena Rostova', role: 'PRESIDENT', yearMajor: 'Senior • CS & Mathematics', avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120' },
    { name: 'Marcus Vance', role: 'VP ENGINEERING', yearMajor: 'Junior • Robotics Engineering', avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120' },
    { name: 'Sarah Jenkins', role: 'TREASURER & GRANTS', yearMajor: 'Junior • Data Analytics', avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120' },
    { name: 'Julian Chen', role: 'OUTREACH & HACKATHONS', yearMajor: 'Sophomore • Cognitive Science', avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120' },
  ];

  async ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id') || 'club-aiml';
    const c = await this.clubService.getClub(id);
    this.club.set(c);
  }

  private toast = inject(ToastService);

  inviteStudent(): void {
    this.toast.success('Invitation Generated', 'Exclusive member referral link copied to clipboard.');
  }

  shareClub(): void {
    navigator.clipboard?.writeText(window.location.href);
    this.toast.info('Link Copied', 'Club link copied to clipboard.');
  }
}
