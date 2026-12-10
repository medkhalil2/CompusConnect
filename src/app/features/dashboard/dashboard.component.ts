import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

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
            <span>FALL 2025 • SEMESTER 1 • Week 6 of 16</span>
          </div>
          <h1 class="hero-title">Welcome back, {{ auth.currentUser()?.firstName || 'Priya' }}!</h1>
          <p class="hero-subtitle">
            You have 2 events scheduled this week and 1 club milestone pending review. Keep your academic momentum soaring.
          </p>
        </div>
        <div class="hero-actions">
          <button class="hero-btn-primary" routerLink="/events">
            <mat-icon>event</mat-icon>
            <span>Browse Events</span>
            <kbd class="key-hint">E</kbd>
          </button>
          <button class="hero-btn-ghost" routerLink="/events">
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
              <span class="stat-number">4</span>
              <span class="stat-unit">registered</span>
            </div>
            <div class="stat-subtext">
              <span class="dot-indicator blue"></span>
              <span>Next: Tomorrow at 10 AM</span>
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
              <span class="stat-number">3</span>
              <span class="stat-unit">active joined</span>
            </div>
            <div class="stat-subtext">
              <span class="dot-indicator purple"></span>
              <span>1 leadership office</span>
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
              <span class="stat-number">5</span>
              <span class="stat-unit">new updates</span>
            </div>
            <div class="stat-subtext">
              <span class="dot-indicator amber"></span>
              <span>2 high urgency alerts</span>
            </div>
          </div>
          <div class="stat-icon-badge amber">
            <mat-icon>notifications</mat-icon>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-main">
            <span class="stat-meta">PENDING REGISTRATIONS</span>
            <div class="stat-value-row">
              <span class="stat-number">1</span>
              <span class="stat-unit">in review</span>
            </div>
            <div class="stat-subtext">
              <span class="dot-indicator gray"></span>
              <span>Faculty advisor check</span>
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
              <a routerLink="/events" class="action-link">View All Registrations →</a>
            </div>

            <div class="registered-events-list">
              <!-- Event 1 -->
              <div class="registered-event-item">
                <div class="date-badge">
                  <span class="date-month">OCT</span>
                  <span class="date-day">24</span>
                </div>
                <div class="event-info-col">
                  <div class="meta-line">
                    <span class="tag-chip chip-confirmed">Confirmed #REG-8921</span>
                    <span class="meta-dot">•</span>
                    <span class="meta-time-hint">In 3 Days</span>
                  </div>
                  <h3 class="event-heading">
                    <a routerLink="/events/evt-hackforge">Episup Annual Hackathon 2025: Autonomous Systems</a>
                  </h3>
                  <div class="event-details-row">
                    <span class="detail-item">
                      <mat-icon>schedule</mat-icon>
                      10:00 AM - 4:00 PM EST
                    </span>
                    <span class="detail-item">
                      <mat-icon>place</mat-icon>
                      Science Hall 301 (Robotics Lab)
                    </span>
                  </div>
                  <div class="pill-tags-row">
                    <span class="event-subpill">Hackathon</span>
                    <span class="event-subpill">Tech</span>
                    <span class="event-subpill">Lunch Provided</span>
                  </div>
                </div>
                <div class="event-actions-col">
                  <a routerLink="/events/evt-hackforge" class="btn-primary btn-sm">View Ticket</a>
                  <button class="btn-ghost btn-sm" (click)="cancelRegistration('REG-8921')">Cancel</button>
                </div>
              </div>

              <!-- Event 2 -->
              <div class="registered-event-item">
                <div class="date-badge">
                  <span class="date-month">NOV</span>
                  <span class="date-day">02</span>
                </div>
                <div class="event-info-col">
                  <div class="meta-line">
                    <span class="tag-chip chip-confirmed">Confirmed #REG-9104</span>
                    <span class="meta-online-check">Online Webinar Link Verified</span>
                  </div>
                  <h3 class="event-heading">
                    <a routerLink="/events/evt-hackforge">AI in Robotics Symposium: Ethics & Hardware Frontiers</a>
                  </h3>
                  <div class="event-details-row">
                    <span class="detail-item">
                      <mat-icon>schedule</mat-icon>
                      01:30 PM - 03:30 PM EST
                    </span>
                    <span class="detail-item">
                      <mat-icon>videocam</mat-icon>
                      Main Auditorium & Virtual Stream
                    </span>
                  </div>
                  <div class="pill-tags-row">
                    <span class="event-subpill">Symposium</span>
                    <span class="event-subpill">AI Ethics</span>
                    <span class="event-subpill">Keynote</span>
                  </div>
                </div>
                <div class="event-actions-col">
                  <a routerLink="/events/evt-hackforge" class="btn-primary btn-sm">View Ticket</a>
                  <button class="btn-ghost btn-sm" (click)="cancelRegistration('REG-9104')">Cancel</button>
                </div>
              </div>
            </div>
          </div>

          <!-- Featured Events Section -->
          <div class="featured-events-block">
            <div class="featured-header">
              <div>
                <h2 class="featured-title">Upcoming Featured Events</h2>
                <p class="featured-subtitle">High-demand campus seminars, networking nights, and symposia</p>
              </div>
              <div class="filter-pills">
                <span class="filter-label">Filter:</span>
                <button class="filter-btn active">All</button>
                <button class="filter-btn">Academic</button>
                <button class="filter-btn">Career</button>
              </div>
            </div>

            <div class="featured-grid">
              <!-- Card 1 -->
              <div class="episup-card featured-card">
                <div class="card-img-wrapper">
                  <img src="https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=600" alt="Quantum Computing" />
                  <span class="category-chip academic">ACADEMIC</span>
                  <span class="date-overlay-chip">Nov 14 • 02:00 PM EST</span>
                </div>
                <div class="card-body">
                  <div class="host-line">
                    <span class="host-name">Organized by Quantum Lab</span>
                    <span class="high-demand-badge">⚡ High Demand</span>
                  </div>
                  <h3 class="card-title">
                    <a routerLink="/events/evt-quantum">Quantum Computing & Post-Silicon...</a>
                  </h3>
                  <p class="card-desc">
                    Join Distinguished Professor Dr. Marcus Vance for an open laboratory exhibition and lecture on error...
                  </p>
                  
                  <div class="capacity-block">
                    <div class="capacity-labels">
                      <span>Capacity: 184/200 spots filled</span>
                      <span class="pct">92%</span>
                    </div>
                    <div class="episup-progress-track">
                      <div class="episup-progress-fill" style="width: 92%"></div>
                    </div>
                  </div>

                  <div class="card-footer-row">
                    <div class="loc-text">
                      <mat-icon>place</mat-icon>
                      <span>Bell Hall 104</span>
                    </div>
                    <button class="btn-primary btn-sm" routerLink="/events/evt-hackforge">Register Now</button>
                  </div>
                </div>
              </div>

              <!-- Card 2 -->
              <div class="episup-card featured-card">
                <div class="card-img-wrapper">
                  <img src="https://images.unsplash.com/photo-1511578314322-379afb476865?w=600" alt="Tech Career" />
                  <span class="category-chip career">CAREER</span>
                  <span class="date-overlay-chip">Nov 18 • 09:30 AM EST</span>
                </div>
                <div class="card-body">
                  <div class="host-line">
                    <span class="host-name">Episup Career Development Center</span>
                    <span class="recruiters-badge">40+ Recruiters</span>
                  </div>
                  <h3 class="card-title">
                    <a routerLink="/events/evt-career-exec">Fall Tech & Engineering Executive...</a>
                  </h3>
                  <p class="card-desc">
                    Direct on-campus interviews with Fortune 100 technology leads, federal labs, and venture-backed...
                  </p>

                  <div class="capacity-block">
                    <div class="capacity-labels">
                      <span>Capacity: 340/500 registered</span>
                      <span class="pct">68%</span>
                    </div>
                    <div class="episup-progress-track">
                      <div class="episup-progress-fill" style="width: 68%"></div>
                    </div>
                  </div>

                  <div class="card-footer-row">
                    <div class="loc-text">
                      <mat-icon>place</mat-icon>
                      <span>University Fieldhouse</span>
                    </div>
                    <button class="btn-primary btn-sm" routerLink="/events/evt-hackforge">Register Now</button>
                  </div>
                </div>
              </div>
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
              <span class="badge-tag badge-crimson">3 ACTIVE</span>
            </div>

            <div class="announcements-mini-list">
              <!-- Item 1 -->
              <div class="announcement-mini-item">
                <div class="ann-top">
                  <span class="ann-label red">ACADEMIC DEADLINE</span>
                  <span class="ann-expiry">Expires in 2d</span>
                </div>
                <h4 class="ann-heading">Midterm Course Drop without Penalty (W-Grade)</h4>
                <p class="ann-snippet">Office of the University Registrar confirms the portal closes strictly at 11:59 PM Friday. Advisor sign-off...</p>
                <div class="ann-footer">
                  <span class="ann-author">By: Registrar Bureau</span>
                  <a routerLink="/announcements" class="ann-link">Guidelines →</a>
                </div>
              </div>

              <!-- Item 2 -->
              <div class="announcement-mini-item">
                <div class="ann-top">
                  <span class="ann-label amber">EMERGENCY NOTICE</span>
                  <span class="ann-expiry">Today, 08:15 AM</span>
                </div>
                <h4 class="ann-heading">West Campus Water Main Maintenance</h4>
                <p class="ann-snippet">Hydration stations and laboratory chilled loops in Euler Hall operate at reduced pressure until 4:00...</p>
                <div class="ann-footer">
                  <span class="ann-author">By: Campus Facilities</span>
                  <a routerLink="/announcements" class="ann-link">Map details →</a>
                </div>
              </div>

              <!-- Item 3 -->
              <div class="announcement-mini-item">
                <div class="ann-top">
                  <span class="ann-label blue">GLOBAL FELLOWSHIP</span>
                  <span class="ann-expiry">Oct 28</span>
                </div>
                <h4 class="ann-heading">Rhodes & Marshall Scholar Mentorship Open Call</h4>
                <p class="ann-snippet">Provost Office hosts mandatory orientation seminar for honors juniors and seniors pursuing...</p>
                <div class="ann-footer">
                  <span class="ann-author">By: Dean of Honors</span>
                  <a routerLink="/announcements" class="ann-link">RSVP →</a>
                </div>
              </div>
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
              <div class="club-row-item" routerLink="/clubs/club-aiml">
                <div class="club-short-badge blue">ECC</div>
                <div class="club-details">
                  <strong class="club-name">Episup Coding Club</strong>
                  <span class="club-members">324 members</span>
                </div>
                <span class="membership-pill member">Member</span>
              </div>

              <div class="club-row-item" routerLink="/clubs/club-chronicle">
                <div class="club-short-badge purple">DG</div>
                <div class="club-details">
                  <strong class="club-name">Design Guild</strong>
                  <span class="club-members">158 members</span>
                </div>
                <span class="membership-pill lead">Lead Designer</span>
              </div>

              <div class="club-row-item" routerLink="/clubs/club-aiml">
                <div class="club-short-badge cyan">AIR</div>
                <div class="club-details">
                  <strong class="club-name">AI & Robotics Research</strong>
                  <span class="club-members">86 members</span>
                </div>
                <span class="membership-pill member">Member</span>
              </div>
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
              <div class="rec-club-item">
                <div class="rec-icon-box purple">
                  <mat-icon>biotech</mat-icon>
                </div>
                <div class="rec-info">
                  <strong class="rec-name">BioTech Innovation Lab</strong>
                  <span class="rec-sub">94 members • 12 mutual</span>
                </div>
                <button class="btn-join" (click)="joinClub('BioTech Innovation Lab')">+ Join</button>
              </div>

              <div class="rec-club-item">
                <div class="rec-icon-box blue">
                  <mat-icon>trending_up</mat-icon>
                </div>
                <div class="rec-info">
                  <strong class="rec-name">Quant Trading Society</strong>
                  <span class="rec-sub">218 members • CS focused</span>
                </div>
                <button class="btn-join" (click)="joinClub('Quant Trading Society')">+ Join</button>
              </div>

              <div class="rec-club-item">
                <div class="rec-icon-box cyan">
                  <mat-icon>public</mat-icon>
                </div>
                <div class="rec-info">
                  <strong class="rec-name">Collegiate Model UN</strong>
                  <span class="rec-sub">112 members • Global travel</span>
                </div>
                <button class="btn-join" (click)="joinClub('Collegiate Model UN')">+ Join</button>
              </div>
            </div>
          </div>

        </div>
      </div>

      <!-- Bottom Academic Shortcuts & System Sync Bar -->
      <section class="shortcuts-sync-bar" aria-label="Shortcuts and system status">
        <div class="shortcuts-left">
          <span class="shortcut-title">
            <mat-icon class="shortcut-icon">keyboard</mat-icon>
            Academic Shortcuts:
          </span>
          <span class="shortcut-pill"><kbd>?</kbd> Open command palette</span>
          <span class="shortcut-pill"><kbd>G</kbd> + <kbd>E</kbd> Jump to Events</span>
          <span class="shortcut-pill"><kbd>G</kbd> + <kbd>C</kbd> Jump to Clubs</span>
        </div>
        <div class="sync-right">
          <span class="sync-dot"></span>
          <span>Episup Central Sync: Online</span>
        </div>
      </section>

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

  /* Bottom Shortcuts & Sync Bar */
  .shortcuts-sync-bar {
    margin-top: 28px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 10px 16px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.75rem;
    color: var(--neutral-500);

    @media (max-width: 768px) {
      flex-direction: column;
      gap: 10px;
      align-items: flex-start;
    }
  }

  .shortcuts-left {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .shortcut-title {
    display: flex;
    align-items: center;
    gap: 4px;
    font-weight: 600;
    color: var(--neutral-700);

    .shortcut-icon { font-size: 16px; width: 16px; height: 16px; }
  }

  .shortcut-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;

    kbd {
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 3px;
      padding: 1px 4px;
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      color: var(--neutral-700);
    }
  }

  .sync-right {
    display: flex;
    align-items: center;
    gap: 6px;
    font-family: var(--font-mono);
    font-size: 0.725rem;
    color: var(--neutral-600);
  }

  .sync-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background-color: #10b981;
  }
  `]
})
export class DashboardComponent {
  auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  cancelRegistration(regCode: string): void {
    this.toast.info('Registration Cancelled', `Your ticket pass ${regCode} has been withdrawn.`);
  }

  joinClub(clubName: string): void {
    this.toast.success('Membership Requested', `Your application to join ${clubName} has been submitted.`);
  }
}
