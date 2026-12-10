import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatBadgeModule } from '@angular/material/badge';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { NotificationType } from '../../core/models';

@Component({
  selector: 'app-sidenav',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatDividerModule,
    MatExpansionModule,
    MatSidenavModule,
    MatBadgeModule,
  ],
  template: `
  <mat-drawer-container class="sidenav-container" autosize>
    <mat-drawer #drawer mode="over" position="start" [opened]="opened()" (openedChange)="openedChange.emit($event)">
      <div class="sidenav-content">
        <!-- Header -->
        <div class="sidenav-header">
          <a routerLink="/dashboard" class="brand-link" (click)="close()">
            <span class="brand-icon" aria-hidden="true">
              <mat-icon>school</mat-icon>
            </span>
            <span class="brand-text">CampusConnect</span>
            <span class="brand-tagline">Episup</span>
          </a>
          <button mat-icon-button class="close-btn" (click)="close()" aria-label="Close menu">
            <mat-icon>close</mat-icon>
          </button>
        </div>

        <mat-divider></mat-divider>

        <!-- User Profile Section -->
        @if (auth.isAuthenticated()) {
          <div class="user-section">
            <!-- close() lives on the link, not the wrapper, so keyboard
                 activation closes the drawer too. -->
            <a routerLink="/profile" class="user-link" (click)="close()">
              <div class="user-avatar" [style.background-image]="'url(' + (auth.currentUser()?.avatarUrl || '') + ')'">
                @if (!auth.currentUser()?.avatarUrl) {
                  <mat-icon>person</mat-icon>
                }
              </div>
              <div class="user-info">
                <div class="user-name">{{ auth.currentUser()?.firstName }} {{ auth.currentUser()?.lastName }}</div>
                <div class="user-role">{{ getRoleLabel(auth.currentUser()?.role) }}</div>
              </div>
            </a>
            <div class="user-stats">
              <div class="stat">
                <span class="stat-value">{{ notificationService.unreadCount() }}</span>
                <span class="stat-label">Notifications</span>
              </div>
            </div>
          </div>
          <mat-divider></mat-divider>
        }

        <!-- Navigation -->
        <nav class="sidenav-nav" aria-label="Main navigation">
          @if (!auth.isAuthenticated()) {
            <a mat-list-item routerLink="/auth/login" (click)="close()" routerLinkActive="active">
              <mat-icon matListItemIcon>login</mat-icon>
              <span matListItemTitle>Sign In</span>
            </a>
            <a mat-list-item routerLink="/auth/register" (click)="close()" class="register-link">
              <mat-icon matListItemIcon>person_add</mat-icon>
              <span matListItemTitle>Get Started</span>
            </a>
          } @else {
            <a mat-list-item routerLink="/dashboard" (click)="close()" routerLinkActive="active" [routerLinkActiveOptions]="{exact: true}">
              <mat-icon matListItemIcon>dashboard</mat-icon>
              <span matListItemTitle>Dashboard</span>
            </a>
            <a mat-list-item routerLink="/events" (click)="close()" routerLinkActive="active">
              <mat-icon matListItemIcon>event</mat-icon>
              <span matListItemTitle>Events</span>
            </a>
            <a mat-list-item routerLink="/clubs" (click)="close()" routerLinkActive="active">
              <mat-icon matListItemIcon>groups</mat-icon>
              <span matListItemTitle>Clubs</span>
            </a>
            <a mat-list-item routerLink="/announcements" (click)="close()" routerLinkActive="active">
              <mat-icon matListItemIcon>announcement</mat-icon>
              <span matListItemTitle>Announcements</span>
            </a>
            <a mat-list-item routerLink="/calendar" (click)="close()" routerLinkActive="active">
              <mat-icon matListItemIcon>calendar_month</mat-icon>
              <span matListItemTitle>Calendar</span>
            </a>
            <a mat-list-item routerLink="/notifications" (click)="close()" routerLinkActive="active">
              <mat-icon matListItemIcon>notifications</mat-icon>
              <span matListItemTitle>Notifications</span>
              @if (notificationService.unreadCount() > 0) {
                <span class="nav-badge" matBadge="{{ notificationService.unreadCount() }}" matBadgeColor="warn" matBadgeSize="small"></span>
              }
            </a>
            <a mat-list-item routerLink="/profile" (click)="close()" routerLinkActive="active">
              <mat-icon matListItemIcon>person</mat-icon>
              <span matListItemTitle>Profile</span>
            </a>
            @if (auth.isClubAdmin() || auth.isAdmin() || auth.isFaculty()) {
              <mat-divider></mat-divider>
              <a mat-list-item routerLink="/admin" (click)="close()" routerLinkActive="active">
                <mat-icon matListItemIcon>admin_panel_settings</mat-icon>
                <span matListItemTitle>Admin Panel</span>
              </a>
            }
          }
        </nav>

        <mat-divider></mat-divider>

        <!-- Quick Actions (when authenticated) -->
        @if (auth.isAuthenticated()) {
          <div class="quick-actions">
            <h3 class="section-title">Quick Actions</h3>
            <div class="action-grid">
              <button mat-flat-button color="primary" class="action-btn" routerLink="/events/new" (click)="close()">
                <mat-icon>add</mat-icon>
                <span>Create Event</span>
              </button>
              <button mat-stroked-button class="action-btn" routerLink="/clubs/new" (click)="close()">
                <mat-icon>group_add</mat-icon>
                <span>Start Club</span>
              </button>
            </div>
          </div>
          <mat-divider></mat-divider>
        }

        <!-- Footer -->
        <div class="sidenav-footer">
          <div class="version">v0.1.0 (Prototype)</div>
          <div class="links">
            <a href="#" target="_blank" rel="noopener">Privacy</a>
            <span>·</span>
            <a href="#" target="_blank" rel="noopener">Terms</a>
            <span>·</span>
            <a href="#" target="_blank" rel="noopener">Support</a>
          </div>
        </div>
      </div>
    </mat-drawer>
  </mat-drawer-container>
  `,
  styles: [`
  .sidenav-container {
    width: 100%;
    height: 100%;
    background: transparent;
  }

  .sidenav-content {
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: 16px;
    background: white;
  }

  .sidenav-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 0;
  }

  .brand-link {
    display: flex;
    align-items: center;
    gap: 10px;
    text-decoration: none;
    color: #BA342E;
    font-weight: 600;
  }

  .brand-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border-radius: 10px;
    background: #fef2f1;
    color: #BA342E;
  }

  .brand-icon mat-icon {
    font-size: 24px;
    width: 24px;
    height: 24px;
  }

  .brand-text {
    font-size: 1.125rem;
    letter-spacing: -0.02em;
  }

  .brand-tagline {
    font-size: 0.625rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    padding: 2px 6px;
    border-radius: 4px;
    background: #fef2f1;
    color: #BA342E;
  }

  .close-btn {
    color: #6b7280;
  }

  .user-section {
    padding: 8px 0;
  }

  .user-link {
    display: flex;
    align-items: center;
    gap: 12px;
    text-decoration: none;
    color: inherit;
    padding: 8px;
    border-radius: 12px;
    transition: background 0.2s;
  }

  .user-link:hover {
    background: #f9fafb;
  }

  .user-avatar {
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background-size: cover;
    background-position: center;
    background-color: #f3f4f6;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #9ca3af;
  }

  .user-avatar mat-icon {
    font-size: 24px;
    width: 24px;
    height: 24px;
  }

  .user-info {
    flex: 1;
    min-width: 0;
  }

  .user-name {
    font-weight: 600;
    font-size: 0.9375rem;
    color: #1f2937;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .user-role {
    font-size: 0.6875rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #BA342E;
    margin-top: 2px;
    display: inline-block;
    padding: 2px 8px;
    background: #fef2f1;
    border-radius: 12px;
  }

  .user-stats {
    display: flex;
    justify-content: flex-end;
    margin-top: 8px;
    padding-right: 8px;
  }

  .stat {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
  }

  .stat-value {
    font-weight: 700;
    font-size: 1.125rem;
    color: #BA342E;
  }

  .stat-label {
    font-size: 0.625rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #9ca3af;
  }

  .sidenav-nav {
    flex: 1;
    overflow-y: auto;
    margin: 8px -16px;
    padding: 8px 16px;
  }

  .sidenav-nav a[mat-list-item] {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    border-radius: 12px;
    margin: 4px 0;
    color: #374151;
    font-weight: 500;
    font-size: 0.9375rem;
    transition: all 0.2s;
  }

  .sidenav-nav a[mat-list-item]:hover {
    background: #f3f4f6;
    color: #1f2937;
  }

  .sidenav-nav a[mat-list-item].active {
    background: #fef2f1;
    color: #BA342E;
  }

  .sidenav-nav a[mat-list-item] mat-icon {
    font-size: 24px;
    width: 24px;
    height: 24px;
    color: #6b7280;
  }

  .sidenav-nav a[mat-list-item].active mat-icon {
    color: #BA342E;
  }

  .sidenav-nav .register-link {
    background: #BA342E;
    color: white !important;
  }

  .sidenav-nav .register-link:hover {
    background: #c22b23;
    color: white !important;
  }

  .sidenav-nav .register-link mat-icon {
    color: white !important;
  }

  .nav-badge {
    margin-left: auto;
  }

  .quick-actions {
    padding: 8px 0;
  }

  .section-title {
    font-size: 0.75rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #9ca3af;
    margin: 0 0 12px 4px;
  }

  .action-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .action-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 16px 12px;
    border-radius: 12px;
    font-weight: 500;
    font-size: 0.8125rem;
  }

  .action-btn mat-icon {
    font-size: 24px;
    width: 24px;
    height: 24px;
  }

  .sidenav-footer {
    padding-top: 16px;
    border-top: 1px solid #e5e7eb;
    margin-top: auto;
  }

  .version {
    font-size: 0.6875rem;
    color: #9ca3af;
    margin-bottom: 12px;
  }

  .links {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.75rem;
    color: #6b7280;
  }

  .links a {
    color: #6b7280;
    text-decoration: none;
  }

  .links a:hover {
    color: #BA342E;
    text-decoration: underline;
  }

  /* Material drawer overrides */
  ::ng-deep .mat-mdc-drawer-container {
    background: transparent;
  }

  ::ng-deep .mat-mdc-drawer {
    background: white;
    box-shadow: 4px 0 24px rgba(0,0,0,0.1);
  }

  ::ng-deep .mat-mdc-drawer-inner-container {
    padding: 0;
  }
  `],
})
export class SidenavComponent {
  auth = inject(AuthService);
  notificationService = inject(NotificationService);
  router = inject(Router);

  opened = input.required<boolean>();
  openedChange = output<boolean>();

  close(): void {
    this.openedChange.emit(false);
  }

  getRoleLabel(role?: string): string {
    const labels: Record<string, string> = {
      student: 'Student',
      club_admin: 'Club Admin',
      faculty: 'Faculty',
      admin: 'Administrator',
    };
    // Fall back to a generic label rather than leaking a raw role enum
    // (e.g. "club_admin") into the UI.
    return labels[role || ''] || 'User';
  }

  getNotificationIcon(type: NotificationType): string {
    return NotificationService.getTypeIcon(type);
  }

  getNotificationColor(type: NotificationType): string {
    return NotificationService.getTypeColor(type);
  }
}