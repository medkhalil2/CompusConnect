import { Component, computed, inject, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatBadgeModule } from '@angular/material/badge';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { FormsModule } from '@angular/forms';
import { NotificationService } from '../../core/services/notification.service';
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
          @if (notificationService.unreadCount() > 0) {
            <span class="bell-badge">{{ notificationService.unreadCount() }}</span>
          }
        </button>
        <mat-menu #notifMenu="matMenu" xPosition="before" class="episup-menu notif-menu">
          <div class="menu-header">
            <strong>Notifications ({{ notificationService.unreadCount() }} unread)</strong>
            <a routerLink="/notifications" class="view-all-link">View all</a>
          </div>
          <a mat-menu-item routerLink="/notifications">
            <mat-icon class="text-crimson">notifications</mat-icon>
            <div class="notif-line">
              <span class="notif-title">{{ notificationService.unreadCount() > 0 ? 'You have unread notifications' : 'You are all caught up' }}</span>
              <span class="notif-meta">Open your notification inbox</span>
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
    background-color: var(--bg-page);
    border-bottom: 1px solid var(--line);
    position: sticky;
    top: 0;
    z-index: 1000;
  }

  .header-inner {
    max-width: 1400px;
    margin: 0 auto;
    padding: 0 24px;
    min-height: 64px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }

  .brand-container {
    display: flex;
    align-items: center;
    gap: 10px;
    text-decoration: none;
    flex-shrink: 0;
    min-height: 40px;
    border-radius: 8px;

    &:focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }
  }

  .crest-logo { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; }

  .brand-text-col { display: flex; flex-direction: column; line-height: 1; }

  .brand-title {
    font-family: var(--font-display);
    font-size: 1.5rem;
    font-weight: 800;
    text-transform: uppercase;
    color: var(--ink);
    letter-spacing: 0;
    line-height: .95;
  }

  .brand-subtitle {
    font-family: var(--font-body);
    font-size: 0.75rem;
    font-weight: 500;
    color: var(--mute);
    margin-top: 2px;
  }

  .main-nav { display: flex; align-items: center; gap: 4px; height: 64px; }

  .nav-tab {
    display: flex;
    align-items: center;
    height: 64px;
    padding: 0 14px;
    font-family: var(--font-body);
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--mute);
    text-decoration: none;
    border-bottom: 2px solid transparent;
    transition: color .15s ease, border-color .15s ease;
    white-space: nowrap;

    &:hover { color: var(--ink); }
    &:focus-visible { outline: 2px solid var(--hot); outline-offset: -4px; border-radius: 6px; }

    &.active {
      color: var(--ink);
      font-weight: 600;
      border-bottom-color: var(--hot);
    }
  }

  .right-actions { display: flex; align-items: center; gap: 12px; }

  .header-search-wrapper {
    display: flex;
    align-items: center;
    gap: 6px;
    background: var(--bg-card);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 6px 10px;
    min-height: 36px;
    width: 240px;
    cursor: text;
    transition: border-color .15s ease;

    &:focus-within { border-color: var(--hot); }

    .search-icon { font-size: 18px; width: 18px; height: 18px; color: var(--mute); }

    input {
      border: none;
      background: transparent;
      outline: none;
      font-family: var(--font-body);
      font-size: 0.875rem;
      color: var(--ink);
      width: 100%;
      min-width: 0;

      &::placeholder { color: var(--mute); }
    }

    .slash-key {
      display: inline-block;
      font-family: var(--font-body);
      font-size: 0.75rem;
      color: var(--mute);
      background: rgba(246,238,236,.08);
      border-radius: 4px;
      padding: 1px 6px;
      line-height: 1.3;
    }
  }

  .create-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    background-color: var(--burgundy);
    color: #ffffff;
    font-family: var(--font-body);
    font-size: 0.875rem;
    font-weight: 600;
    min-height: 36px;
    padding: 0 12px 0 10px;
    border-radius: 8px;
    border: none;
    cursor: pointer;
    transition: background-color .15s ease;

    &:hover { background-color: var(--primary-hover); }
    &:focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }

    .create-icon { font-size: 18px; width: 18px; height: 18px; }
    .caret-icon { font-size: 16px; width: 16px; height: 16px; margin-left: 2px; }
  }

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
    color: var(--mute);
    transition: background-color .15s ease, color .15s ease;

    &:hover { background: rgba(246,238,236,.08); color: var(--ink); }
    &:focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }

    mat-icon { font-size: 22px; }

    .bell-badge {
      position: absolute;
      top: 2px;
      right: 2px;
      background-color: var(--hot);
      color: #120b0d;
      font-size: 0.75rem;
      font-weight: 700;
      min-width: 16px;
      height: 16px;
      padding: 0 3px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
      border: 2px solid var(--bg-page);
      box-sizing: content-box;
    }
  }

  .user-profile-btn {
    position: relative;
    cursor: pointer;
    display: flex;
    align-items: center;
    border-radius: 50%;

    &:focus-visible { outline: 2px solid var(--hot); outline-offset: 3px; }

    .avatar-img {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      object-fit: cover;
      border: 2px solid var(--bg-page);
      box-shadow: 0 0 0 1.5px var(--hot);
    }

    .online-indicator {
      position: absolute;
      bottom: 0;
      right: 0;
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background-color: var(--success);
      border: 2px solid var(--bg-page);
    }
  }

  .user-menu-header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;

    .menu-avatar { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; }

    .user-menu-details {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;

      strong { font-size: 0.9375rem; color: var(--ink); }

      .user-role-pill { font-size: 0.8125rem; color: var(--hot); font-weight: 600; }

      .user-email { font-size: 0.8125rem; color: var(--mute); overflow-wrap: anywhere; }
    }
  }

  .persona-section-title { padding: 6px 16px; font-size: 0.75rem; color: var(--mute); }

  .active-persona { background-color: rgba(246,238,236,.08); color: var(--hot); font-weight: 600; }

  .menu-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 10px 16px;
    color: var(--ink);
    border-bottom: 1px solid var(--line);

    .view-all-link {
      font-size: 0.8125rem;
      color: var(--ink);
      text-decoration: underline;
      text-decoration-color: var(--hot);
      font-weight: 600;
    }
  }

  .notif-line {
    display: flex;
    flex-direction: column;
    line-height: 1.25;

    .notif-title { font-size: 0.875rem; font-weight: 600; color: var(--ink); }
    .notif-meta { font-size: 0.8125rem; color: var(--mute); }
  }

  .text-crimson { color: var(--hot); }

  ::ng-deep .mat-mdc-menu-panel.episup-menu,
  ::ng-deep .mat-mdc-menu-panel {
    background-color: var(--bg-card) !important;
    border: 1px solid var(--line) !important;
    border-radius: 12px !important;
    box-shadow: none !important;
    min-width: 290px !important;
    max-width: min(340px, calc(100vw - 24px)) !important;
    padding: 0 !important;
    overflow: hidden !important;
    opacity: 1 !important;
  }

  ::ng-deep .mat-mdc-menu-content {
    background-color: var(--bg-card) !important;
    padding: 8px 0 !important;
    opacity: 1 !important;
  }

  ::ng-deep .mat-mdc-menu-item {
    background-color: transparent !important;
    color: var(--ink) !important;
    min-height: 44px !important;
    font-size: 0.875rem !important;

    .mat-mdc-menu-item-text { color: var(--ink) !important; }
    mat-icon { color: var(--mute) !important; }

    &:hover, &:focus-visible { background-color: rgba(246,238,236,.08) !important; }
  }

  ::ng-deep .mat-divider { border-top-color: var(--line) !important; }

  @media (prefers-reduced-motion: reduce) {
    .nav-tab, .create-btn, .icon-action-btn, .header-search-wrapper { transition: none; }
  }

  @media (max-width: 1100px) {
    .header-search-wrapper { display: none; }
    .nav-tab { padding: 0 10px; }
  }

  /* Phones and small tablets: brand + actions on the first row, a scrollable nav row beneath. */
  @media (max-width: 860px) {
    .header-inner { flex-wrap: wrap; padding: 0 16px; gap: 0 12px; row-gap: 0; }
    .brand-container { order: 1; min-height: 56px; }
    .right-actions { order: 2; gap: 8px; margin-left: auto; }
    .main-nav {
      order: 3;
      flex: 0 0 100%;
      height: 48px;
      margin: 0 -16px;
      padding: 0 8px;
      border-top: 1px solid var(--line);
      overflow-x: auto;
      scrollbar-width: none;
      &::-webkit-scrollbar { display: none; }
    }
    .nav-tab { height: 48px; flex-shrink: 0; }
  }

  @media (max-width: 480px) {
    .brand-subtitle { display: none; }
    .create-btn { padding: 0 8px; span { display: none; } .caret-icon { display: none; } }
  }
  `]
})
export class HeaderComponent {
  auth = inject(AuthService);
  notificationService = inject(NotificationService);
  private router = inject(Router);

  currentUser = this.auth.currentUser;
  searchQuery = '';
  defaultAvatar = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200';

  userRoleLabel = computed(() => {
    const role = this.auth.userRole();
    if (role === 'admin') return 'System Administrator';
    if (role === 'faculty') return 'Faculty';
    return 'Student';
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
