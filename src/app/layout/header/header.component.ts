import { Component, computed, inject, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatBadgeModule } from '@angular/material/badge';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatIconModule,
    MatMenuModule,
    MatBadgeModule,
    MatDividerModule,
    MatTooltipModule,
    FormsModule,
  ],
  template: `
  <header class="episup-header" role="banner">
    <div class="header-inner">
      <!-- Left: Crest Logo & University Branding -->
      <a routerLink="/dashboard" class="brand-container" aria-label="CampusConnect Episup University">
        <div class="crest-logo" aria-hidden="true">
          <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M18 2L4 8V17C4 25.5 10 32.5 18 34C26 32.5 32 25.5 32 17V8L18 2Z" fill="#9E1B32"/>
            <path d="M18 5L7 9.8V16.5C7 23.5 11.8 29.5 18 31C24.2 29.5 29 23.5 29 16.5V9.8L18 5Z" fill="#801628"/>
            <path d="M18 9L23 13H13L18 9Z" fill="#FFFFFF"/>
            <rect x="14" y="14" width="2" height="7" fill="#FFFFFF"/>
            <rect x="17" y="14" width="2" height="7" fill="#FFFFFF"/>
            <rect x="20" y="14" width="2" height="7" fill="#FFFFFF"/>
            <path d="M11 22H25V24H11V22Z" fill="#FFFFFF"/>
          </svg>
        </div>
        <div class="brand-text-col">
          <span class="brand-title">CampusConnect</span>
          <span class="brand-subtitle">Episup University</span>
        </div>
      </a>

      <!-- Center: Main Navigation -->
      <nav class="main-nav" aria-label="Main navigation">
        <a routerLink="/dashboard" routerLinkActive="active" class="nav-tab">Dashboard</a>
        <a routerLink="/events" routerLinkActive="active" class="nav-tab">Events</a>
        <a routerLink="/clubs" routerLinkActive="active" class="nav-tab">Clubs</a>
        <a routerLink="/announcements" routerLinkActive="active" class="nav-tab">Announcements</a>
        <a routerLink="/calendar" routerLinkActive="active" class="nav-tab">Calendar</a>
        <a *ngIf="auth.isAdmin()" routerLink="/admin" routerLinkActive="active" class="nav-tab">Admin</a>
      </nav>

      <!-- Right: Search, + Create, Notifications, Profile -->
      <div class="right-actions">
        <!-- Search Field with '/' keycap -->
        <!-- Clicking the padding focuses the input; the input itself is the
             real control, so this wrapper is not a keyboard target. -->
        <!-- eslint-disable-next-line @angular-eslint/template/click-events-have-key-events, @angular-eslint/template/interactive-supports-focus -->
        <div class="header-search-wrapper" (click)="searchInput.focus()">
          <mat-icon class="search-icon">search</mat-icon>
          <input 
            #searchInput
            type="text" 
            [(ngModel)]="searchQuery" 
            placeholder="Search portal, courses, clubs..." 
            (keyup.enter)="onSearch()"
            aria-label="Search portal, courses, clubs"
          />
          <kbd class="slash-key">/</kbd>
        </div>

        <!-- Create Button with Dropdown -->
        <button class="create-btn" [matMenuTriggerFor]="createMenu" aria-label="Create new item">
          <mat-icon class="create-icon">add</mat-icon>
          <span>Create</span>
          <mat-icon class="caret-icon">expand_more</mat-icon>
        </button>
        <mat-menu #createMenu="matMenu" xPosition="before" class="episup-menu">
          <a mat-menu-item routerLink="/events/new">
            <mat-icon>event</mat-icon>
            <span>Create Event</span>
          </a>
          <a mat-menu-item routerLink="/clubs/new">
            <mat-icon>groups</mat-icon>
            <span>Start a Club</span>
          </a>
          <a mat-menu-item routerLink="/announcements">
            <mat-icon>campaign</mat-icon>
            <span>Post Announcement</span>
          </a>
        </mat-menu>

        <!-- Notifications Bell -->
        <button class="icon-action-btn" [matMenuTriggerFor]="notifMenu" aria-label="View notifications">
          <mat-icon>notifications_none</mat-icon>
          <span class="bell-badge">3</span>
        </button>
        <mat-menu #notifMenu="matMenu" xPosition="before" class="episup-menu notif-menu">
          <div class="menu-header">
            <strong>Notifications (3 new)</strong>
            <a routerLink="/notifications" class="view-all-link">View all</a>
          </div>
          <a mat-menu-item routerLink="/events/evt-hackforge">
            <mat-icon class="text-crimson">confirmation_number</mat-icon>
            <div class="notif-line">
              <span class="notif-title">Registration Confirmed #REG-8921</span>
              <span class="notif-meta">HackForge: AI Agents in Autonomous Workflows</span>
            </div>
          </a>
          <a mat-menu-item routerLink="/announcements">
            <mat-icon class="text-amber">warning</mat-icon>
            <div class="notif-line">
              <span class="notif-title">West Campus Water Main Notice</span>
              <span class="notif-meta">Euler Hall loop maintenance today</span>
            </div>
          </a>
          <a mat-menu-item routerLink="/clubs/club-aiml">
            <mat-icon class="text-blue">verified</mat-icon>
            <div class="notif-line">
              <span class="notif-title">Club Milestone Approved</span>
              <span class="notif-meta">Design Guild Portfolio Review</span>
            </div>
          </a>
        </mat-menu>

        <!-- User Profile Avatar with Menu -->
        <div class="user-profile-btn" [matMenuTriggerFor]="profileMenu" role="button" tabindex="0" aria-label="User account">
          <img [src]="currentUser()?.avatarUrl || defaultAvatar" [alt]="currentUser()?.firstName" class="avatar-img" />
          <span class="online-indicator"></span>
        </div>
        <mat-menu #profileMenu="matMenu" xPosition="before" class="episup-menu">
          <div class="user-menu-header">
            <img [src]="currentUser()?.avatarUrl || defaultAvatar" class="menu-avatar" alt="" />
            <div class="user-menu-details">
              <strong>{{ currentUser()?.firstName }} {{ currentUser()?.lastName }}</strong>
              <span class="user-role-pill">{{ userRoleLabel() }}</span>
              <small class="user-email">{{ currentUser()?.email }}</small>
            </div>
          </div>
          <mat-divider></mat-divider>
          <a mat-menu-item routerLink="/profile">
            <mat-icon>account_circle</mat-icon>
            <span>My Profile</span>
          </a>
          <a mat-menu-item routerLink="/settings">
            <mat-icon>settings</mat-icon>
            <span>Preferences</span>
          </a>
          <a *ngIf="auth.isAdmin()" mat-menu-item routerLink="/admin">
            <mat-icon>admin_panel_settings</mat-icon>
            <span>Admin Console</span>
          </a>
          <mat-divider></mat-divider>
          <button mat-menu-item (click)="signOut()" class="sign-out-item">
            <mat-icon>logout</mat-icon>
            <span>Sign Out</span>
          </button>
        </mat-menu>
      </div>
    </div>
  </header>
  `,
  styles: [`
  .episup-header {
    background-color: #ffffff;
    border-bottom: 1px solid #e2e8f0;
    position: sticky;
    top: 0;
    z-index: 1000;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  }

  .header-inner {
    max-width: 1400px;
    margin: 0 auto;
    padding: 0 24px;
    height: 64px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }

  /* Left Brand */
  .brand-container {
    display: flex;
    align-items: center;
    gap: 10px;
    text-decoration: none;
    flex-shrink: 0;
  }

  .crest-logo {
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .brand-text-col {
    display: flex;
    flex-direction: column;
    line-height: 1.15;
  }

  .brand-title {
    font-family: var(--font-headline);
    font-size: 1.125rem;
    font-weight: 700;
    color: var(--secondary);
    letter-spacing: -0.02em;
  }

  .brand-subtitle {
    font-family: var(--font-body);
    font-size: 0.6875rem;
    font-weight: 500;
    color: var(--neutral-500);
    letter-spacing: 0.02em;
  }

  /* Center Navigation */
  .main-nav {
    display: flex;
    align-items: center;
    gap: 4px;
    height: 64px;
  }

  .nav-tab {
    display: flex;
    align-items: center;
    height: 64px;
    padding: 0 14px;
    font-family: var(--font-body);
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--neutral-600);
    text-decoration: none;
    border-bottom: 2px solid transparent;
    transition: all 0.15s ease;

    &:hover {
      color: var(--primary);
    }

    &.active {
      color: var(--primary);
      font-weight: 600;
      border-bottom-color: var(--primary);
    }
  }

  /* Right Side Actions */
  .right-actions {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .header-search-wrapper {
    display: flex;
    align-items: center;
    gap: 6px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 6px 10px;
    width: 240px;
    cursor: text;
    transition: all 0.15s ease;

    &:focus-within {
      background: #ffffff;
      border-color: var(--primary);
      box-shadow: 0 0 0 2px rgba(158, 27, 50, 0.12);
      width: 280px;
    }

    .search-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
      color: #94a3b8;
    }

    input {
      border: none;
      background: transparent;
      outline: none;
      font-family: var(--font-body);
      font-size: 0.8125rem;
      color: var(--secondary);
      width: 100%;

      &::placeholder {
        color: #94a3b8;
      }
    }

    .slash-key {
      display: inline-block;
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      color: #64748b;
      background: #e2e8f0;
      border-radius: 4px;
      padding: 1px 5px;
      line-height: 1.2;
    }
  }

  /* Solid Crimson Create Button */
  .create-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    background-color: var(--primary);
    color: #ffffff;
    font-family: var(--font-body);
    font-size: 0.84rem;
    font-weight: 600;
    padding: 7px 12px 7px 10px;
    border-radius: 7px;
    border: none;
    cursor: pointer;
    transition: background-color 0.15s ease;

    &:hover {
      background-color: var(--primary-hover);
    }

    .create-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }

    .caret-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
      margin-left: 2px;
    }
  }

  /* Bell Action Button */
  .icon-action-btn {
    position: relative;
    background: transparent;
    border: none;
    width: 36px;
    height: 36px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    color: var(--neutral-600);
    transition: all 0.15s ease;

    &:hover {
      background: #f1f5f9;
      color: var(--secondary);
    }

    mat-icon {
      font-size: 22px;
    }

    .bell-badge {
      position: absolute;
      top: 5px;
      right: 5px;
      background-color: var(--primary);
      color: #ffffff;
      font-size: 0.65rem;
      font-weight: 700;
      font-family: var(--font-mono);
      min-width: 14px;
      height: 14px;
      border-radius: 7px;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 2px solid #ffffff;
    }
  }

  /* User Avatar */
  .user-profile-btn {
    position: relative;
    cursor: pointer;
    display: flex;
    align-items: center;

    .avatar-img {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      object-fit: cover;
      border: 2px solid #ffffff;
      box-shadow: 0 0 0 1px #cbd5e1;
    }

    .online-indicator {
      position: absolute;
      bottom: 0;
      right: 0;
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background-color: #10b981;
      border: 2px solid #ffffff;
    }
  }

  /* Menu Details */
  .user-menu-header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;

    .menu-avatar {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      object-fit: cover;
    }

    .user-menu-details {
      display: flex;
      flex-direction: column;
      gap: 2px;

      strong {
        font-size: 0.9rem;
        color: var(--secondary);
      }

      .user-role-pill {
        font-family: var(--font-mono);
        font-size: 0.7rem;
        text-transform: uppercase;
        color: var(--primary);
        font-weight: 600;
      }

      .user-email {
        font-size: 0.75rem;
        color: var(--neutral-500);
      }
    }
  }

  .persona-section-title {
    padding: 6px 16px;
    font-size: 0.6875rem;
    font-family: var(--font-mono);
    color: var(--neutral-500);
    letter-spacing: 0.05em;
  }

  .active-persona {
    background-color: #fdf2f4;
    color: var(--primary);
    font-weight: 600;
  }

  .menu-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 16px;
    border-bottom: 1px solid #f1f5f9;

    .view-all-link {
      font-size: 0.75rem;
      color: var(--primary);
      text-decoration: none;
      font-weight: 600;
    }
  }

  .notif-line {
    display: flex;
    flex-direction: column;
    line-height: 1.25;

    .notif-title {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--secondary);
    }
    .notif-meta {
      font-size: 0.725rem;
      color: var(--neutral-500);
    }
  }

  .text-crimson { color: var(--primary); }
  .text-amber { color: #d97706; }
  .text-blue { color: #2563eb; }

  /* Angular Material Menu Solid Styling (No transparency) */
  ::ng-deep .mat-mdc-menu-panel.episup-menu,
  ::ng-deep .mat-mdc-menu-panel {
    background-color: #ffffff !important;
    background: #ffffff !important;
    border: 1px solid #e2e8f0 !important;
    border-radius: 12px !important;
    box-shadow: 0 14px 38px rgba(15, 23, 42, 0.16), 0 4px 10px rgba(15, 23, 42, 0.06) !important;
    min-width: 290px !important;
    max-width: 340px !important;
    padding: 0 !important;
    overflow: hidden !important;
    opacity: 1 !important;
  }

  ::ng-deep .mat-mdc-menu-content {
    background-color: #ffffff !important;
    background: #ffffff !important;
    padding: 8px 0 !important;
    opacity: 1 !important;
  }

  ::ng-deep .mat-mdc-menu-item {
    background-color: transparent !important;
    color: var(--secondary) !important;
    min-height: 42px !important;
    font-size: 0.8125rem !important;

    mat-icon {
      color: #64748b !important;
    }

    &:hover {
      background-color: #f1f5f9 !important;
    }
  }

  ::ng-deep .mat-divider {
    border-top-color: #f1f5f9 !important;
  }

  @media (max-width: 992px) {
    .header-search-wrapper { display: none; }
    .main-nav { gap: 0; }
    .nav-tab { padding: 0 8px; font-size: 0.8rem; }
  }
  `]
})
export class HeaderComponent {
  auth = inject(AuthService);
  private router = inject(Router);

  currentUser = this.auth.currentUser;
  searchQuery = '';
  defaultAvatar = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200';

  userRoleLabel = computed(() => {
    const role = this.auth.userRole();
    if (role === 'admin') return 'System Administrator (Level 4)';
    if (role === 'faculty') return 'Faculty Advisor';
    if (role === 'club_admin') return 'Club President';
    return 'Undergraduate Student (Level 1)';
  });

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent) {
    if (event.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
      event.preventDefault();
      const el = document.querySelector('.header-search-wrapper input') as HTMLInputElement;
      el?.focus();
    }
  }

  signOut(): void {
    this.auth.logout();
    this.router.navigate(['/auth/login']);
  }

  onSearch(): void {
    if (this.searchQuery.trim()) {
      this.router.navigate(['/events'], { queryParams: { q: this.searchQuery } });
    }
  }
}
