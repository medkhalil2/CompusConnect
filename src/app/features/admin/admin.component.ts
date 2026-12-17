import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { AdminService, StoredRole } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { downloadFile } from '../../core/services/download';
import { apiErrorMessage } from '../../core/api/error-message';
import type { AdminStatsDto } from '../../core/api/dto';
import { AuditLog, Club, User } from '../../core/models';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatIconModule,
  ],
  template: `
  <div class="admin-page">
    <div class="page-container">

      <div class="admin-header-row">
        <div>
          <div class="governance-pills">
            <span class="badge-tag badge-blue">INSTITUTIONAL GOVERNANCE</span>
          </div>
          <h1 class="page-title">University Administration & Moderation Console</h1>
          <p class="page-subtitle">
            Club approvals, role management, campus announcements, data exports and the audit trail for Episup University.
          </p>
        </div>

        <div class="admin-meta-col">
          <div class="admin-id-pill">
            <mat-icon>shield</mat-icon>
            <div>
              <span class="pill-lbl">System Administrator</span>
              <strong>{{ auth.currentUser()?.firstName }} {{ auth.currentUser()?.lastName }}</strong>
            </div>
          </div>
          <div class="sync-status-pill">
            <span class="dot-indicator green"></span>
            <div>
              <span class="pill-lbl">LAST REFRESHED</span>
              <strong>{{ refreshedAt() ? (refreshedAt() | date: 'mediumTime') : 'Not yet' }}</strong>
            </div>
          </div>
        </div>
      </div>

      <div class="episup-card admin-tabs-toolbar">
        <div class="tabs-group" role="tablist">
          <button class="admin-tab" role="tab" [class.active]="tab() === 'overview'" [attr.aria-selected]="tab() === 'overview'" (click)="tab.set('overview')">
            <mat-icon>dashboard</mat-icon>
            <span>Overview</span>
          </button>
          <button class="admin-tab" role="tab" [class.active]="tab() === 'users'" [attr.aria-selected]="tab() === 'users'" (click)="openUsers()">
            <mat-icon>manage_accounts</mat-icon>
            <span>User Management</span>
          </button>
        </div>

        <div class="feed-controls">
          <button class="btn-ghost btn-sm" (click)="refresh()">
            <mat-icon>sync</mat-icon>
            <span>Refresh</span>
          </button>
        </div>
      </div>

      @if (tab() === 'overview') {
      <section class="admin-kpi-grid">
        <div class="kpi-metric-card">
          <div class="kpi-main">
            <span class="kpi-sub">EVENTS</span>
            <strong class="kpi-title">Total Events</strong>
            <div class="kpi-val-row">
              <span class="kpi-huge">{{ stats()?.totalEvents ?? '—' }}</span>
              @if (stats(); as s) {
                <span class="active-rate">{{ s.upcomingEvents }} upcoming</span>
              }
            </div>
          </div>
          <div class="kpi-icon-pill blue">
            <mat-icon>calendar_month</mat-icon>
          </div>
        </div>

        <div class="kpi-metric-card">
          <div class="kpi-main">
            <span class="kpi-sub">CLUBS</span>
            <strong class="kpi-title">Registered Student Clubs</strong>
            <div class="kpi-val-row">
              <span class="kpi-huge">{{ stats()?.totalClubs ?? '—' }}</span>
              @if (stats(); as s) {
                <span class="pending-hint">{{ s.pendingClubs }} pending review</span>
              }
            </div>
          </div>
          <div class="kpi-icon-pill coral">
            <mat-icon>groups</mat-icon>
          </div>
        </div>

        <div class="kpi-metric-card">
          <div class="kpi-main">
            <span class="kpi-sub">USERS</span>
            <strong class="kpi-title">Registered Campus Users</strong>
            <div class="kpi-val-row">
              <span class="kpi-huge">{{ stats()?.totalUsers ?? '—' }}</span>
              @if (stats(); as s) {
                <span class="active-rate">{{ s.totalRegistrations }} event registrations</span>
              }
            </div>
          </div>
          <div class="kpi-icon-pill purple">
            <mat-icon>badge</mat-icon>
          </div>
        </div>

        <div class="kpi-metric-card">
          <div class="kpi-main">
            <span class="kpi-sub">ANNOUNCEMENTS</span>
            <strong class="kpi-title">Announcements Published</strong>
            <div class="kpi-val-row">
              <span class="kpi-huge">{{ stats()?.totalAnnouncements ?? '—' }}</span>
            </div>
          </div>
          <div class="kpi-icon-pill coral">
            <mat-icon>campaign</mat-icon>
          </div>
        </div>
      </section>

      <section class="quick-actions-bar">
        <button type="button" class="trigger-card" (click)="toggleBroadcast()">
          <div class="trigger-icon red">
            <mat-icon>campaign</mat-icon>
          </div>
          <div class="trigger-text">
            <strong>Broadcast Campus Alert</strong>
            <span>In-app notice to every user</span>
          </div>
          <mat-icon class="trigger-arrow">arrow_forward</mat-icon>
        </button>

        <button type="button" class="trigger-card" (click)="exportCsv('users')">
          <div class="trigger-icon green">
            <mat-icon>download</mat-icon>
          </div>
          <div class="trigger-text">
            <strong>Export Users</strong>
            <span>CSV of every account</span>
          </div>
          <mat-icon class="trigger-arrow">arrow_forward</mat-icon>
        </button>

        <button type="button" class="trigger-card" (click)="exportCsv('events')">
          <div class="trigger-icon blue">
            <mat-icon>download</mat-icon>
          </div>
          <div class="trigger-text">
            <strong>Export Events</strong>
            <span>CSV of every event</span>
          </div>
          <mat-icon class="trigger-arrow">arrow_forward</mat-icon>
        </button>

        <button type="button" class="trigger-card" (click)="openUsers()">
          <div class="trigger-icon purple">
            <mat-icon>security</mat-icon>
          </div>
          <div class="trigger-text">
            <strong>Manage Roles</strong>
            <span>Grant or revoke access</span>
          </div>
          <mat-icon class="trigger-arrow">arrow_forward</mat-icon>
        </button>
      </section>

      @if (showBroadcast()) {
      <form class="episup-card broadcast-panel" [formGroup]="broadcastForm" (ngSubmit)="sendBroadcast()">
        <div class="panel-title-row">
          <mat-icon class="panel-icon text-crimson">campaign</mat-icon>
          <h3 class="panel-title">Broadcast Campus Alert</h3>
        </div>
        <p class="panel-subtitle">Published as a campus-wide announcement and delivered to every user as an in-app notification.</p>

        <label class="field">
          <span class="field-label">Type</span>
          <select formControlName="type">
            <option value="global">Announcement</option>
            <option value="emergency">Emergency</option>
          </select>
        </label>
        <label class="field">
          <span class="field-label">Title</span>
          <input type="text" formControlName="title" maxlength="200" />
        </label>
        <label class="field">
          <span class="field-label">Message</span>
          <textarea formControlName="content" rows="4" maxlength="10000"></textarea>
        </label>

        <div class="broadcast-actions">
          <button type="button" class="btn-ghost btn-sm" (click)="toggleBroadcast()">Cancel</button>
          <button type="submit" class="btn-primary btn-sm" [disabled]="broadcastForm.invalid || broadcasting()">
            {{ broadcasting() ? 'Sending…' : 'Send to all users' }}
          </button>
        </div>
      </form>
      }

      <div class="admin-panels-grid">

        <div class="episup-card table-panel">
          <div class="panel-header">
            <div>
              <div class="panel-title-row">
                <mat-icon class="panel-icon text-crimson">fact_check</mat-icon>
                <h3 class="panel-title">Club Applications</h3>
                <span class="badge-tag badge-crimson">{{ pendingTotal() }} PENDING REVIEW</span>
              </div>
              <p class="panel-subtitle">A rejected club keeps its record: the creator can edit it and submit it again.</p>
            </div>
          </div>

          <div class="table-responsive">
            <table class="approvals-table">
              <thead>
                <tr>
                  <th>CLUB NAME</th>
                  <th>PROPOSED PRESIDENT</th>
                  <th>CATEGORY</th>
                  <th>SUBMITTED</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                @for (item of pending(); track item.id) {
                <tr>
                  <td class="club-cell">
                    <div class="club-icon-sq">
                      <mat-icon>groups</mat-icon>
                    </div>
                    <div>
                      <strong class="c-name">{{ item.name }}</strong>
                      @if (item.code) {
                        <span class="c-code">{{ item.code }}</span>
                      }
                    </div>
                  </td>
                  <td class="pres-cell">
                    <strong>{{ item.presidentName }}</strong>
                  </td>
                  <td>
                    <span class="cat-pill">{{ item.category }}</span>
                  </td>
                  <td class="date-cell">{{ item.createdAt | date: 'mediumDate' }}</td>
                  <td class="actions-cell">
                    <button class="btn-approve" (click)="approveClub(item)" [disabled]="acting() === item.id" title="Approve" aria-label="Approve club">
                      <mat-icon>check</mat-icon>
                    </button>
                    <button class="btn-reject" (click)="startReject(item)" [disabled]="acting() === item.id" title="Reject" aria-label="Reject club">
                      <mat-icon>close</mat-icon>
                    </button>
                  </td>
                </tr>
                @if (rejecting()?.id === item.id) {
                <tr class="reject-row">
                  <td colspan="5">
                    <div class="reject-form">
                      <label class="field-label" [attr.for]="'reason-' + item.id">Reason for rejecting {{ item.name }} (shown to its creator)</label>
                      <input [id]="'reason-' + item.id" #reason type="text" maxlength="500" [value]="rejectReason()" (input)="rejectReason.set(reason.value)" />
                      <button class="btn-ghost btn-sm" (click)="cancelReject()">Cancel</button>
                      <button class="btn-primary btn-sm" (click)="confirmReject()" [disabled]="!rejectReason().trim() || acting() === item.id">Reject club</button>
                    </div>
                  </td>
                </tr>
                }
                } @empty {
                <tr>
                  <td colspan="5" class="empty-cell">No clubs are waiting for review.</td>
                </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="table-pagination">
            <span class="pag-records">Showing {{ pending().length }} of {{ pendingTotal() }} pending clubs</span>
            <div class="pag-buttons">
              <button class="btn-ghost btn-sm" [disabled]="pendingPage() <= 1" (click)="goPending(pendingPage() - 1)">Previous</button>
              <span class="page-num-pill">Page {{ pendingPage() }} of {{ pendingPages() }}</span>
              <button class="btn-ghost btn-sm" [disabled]="pendingPage() >= pendingPages()" (click)="goPending(pendingPage() + 1)">Next</button>
            </div>
          </div>
        </div>

        <div class="episup-card log-panel">
          <div class="panel-header">
            <div>
              <div class="panel-title-row">
                <mat-icon class="panel-icon text-crimson">sensors</mat-icon>
                <h3 class="panel-title">Platform Audit Log</h3>
              </div>
              <p class="panel-subtitle">Privileged actions: club decisions, role changes, campus announcements and deletions.</p>
            </div>
          </div>

          <div class="audit-stream-list">
            @for (log of audit(); track log.id) {
            <div class="audit-item">
              <div class="audit-icon-col" [ngClass]="log.category">
                @switch (log.category) {
                  @case ('security') { <mat-icon>gpp_bad</mat-icon> }
                  @case ('governance') { <mat-icon>task_alt</mat-icon> }
                  @case ('broadcast') { <mat-icon>campaign</mat-icon> }
                  @case ('iam') { <mat-icon>vpn_key</mat-icon> }
                }
              </div>
              <div class="audit-content">
                <div class="audit-top-line">
                  <strong class="audit-title">{{ log.action }}</strong>
                  <span class="audit-time">{{ log.createdAt | date: 'MMM d, h:mm a' }}</span>
                </div>
                <p class="audit-detail">{{ log.summary }}</p>
                <div class="audit-meta-row">
                  <span class="audit-badge" [ngClass]="log.category">{{ log.category | uppercase }}</span>
                  <span class="audit-actor">{{ log.actorName }}</span>
                </div>
              </div>
            </div>
            } @empty {
              <p class="panel-subtitle">Nothing has been recorded yet.</p>
            }
          </div>

          @if (auditPage() < auditPages()) {
          <div class="log-footer">
            <button class="btn-secondary w-full" (click)="loadMoreAudit()">
              <mat-icon>history</mat-icon>
              <span>Load older entries</span>
            </button>
          </div>
          }
        </div>

      </div>
      } @else {
      <div class="episup-card table-panel">
        <div class="panel-header">
          <div>
            <div class="panel-title-row">
              <mat-icon class="panel-icon text-crimson">manage_accounts</mat-icon>
              <h3 class="panel-title">User Management</h3>
              <span class="badge-tag badge-neutral">{{ usersTotal() }} USERS</span>
            </div>
            <p class="panel-subtitle">The platform always keeps at least one administrator; revoking the last one is refused.</p>
          </div>
        </div>

        <div class="table-responsive">
          <table class="approvals-table">
            <thead>
              <tr>
                <th>NAME</th>
                <th>EMAIL</th>
                <th>ROLE</th>
                <th>JOINED</th>
              </tr>
            </thead>
            <tbody>
              @for (u of users(); track u.id) {
              <tr>
                <td><strong class="c-name">{{ u.firstName }} {{ u.lastName }}</strong></td>
                <td>{{ u.email }}</td>
                <td>
                  <select #roleSelect class="role-select" [attr.aria-label]="'Role of ' + u.firstName + ' ' + u.lastName" [value]="u.role" (change)="changeRole(u, roleSelect)">
                    <option value="student">Student</option>
                    <option value="faculty">Faculty</option>
                    <option value="admin">Administrator</option>
                  </select>
                </td>
                <td class="date-cell">{{ u.createdAt | date: 'mediumDate' }}</td>
              </tr>
              } @empty {
              <tr>
                <td colspan="4" class="empty-cell">No users to show.</td>
              </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="table-pagination">
          <span class="pag-records">Showing {{ users().length }} of {{ usersTotal() }} users</span>
          <div class="pag-buttons">
            <button class="btn-ghost btn-sm" [disabled]="usersPage() <= 1" (click)="goUsers(usersPage() - 1)">Previous</button>
            <span class="page-num-pill">Page {{ usersPage() }} of {{ usersPages() }}</span>
            <button class="btn-ghost btn-sm" [disabled]="usersPage() >= usersPages()" (click)="goUsers(usersPage() + 1)">Next</button>
          </div>
        </div>
      </div>
      }

    </div>
  </div>
  `,
  styles: [`
  .admin-page {
    padding-bottom: 40px;
  }

  .admin-header-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 24px;
    gap: 20px;

    @media (max-width: 900px) {
      flex-direction: column;
    }
  }

  .governance-pills {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-bottom: 8px;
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
    max-width: 720px;
    margin: 0;
  }

  .admin-meta-col {
    display: flex;
    gap: 12px;
    flex-shrink: 0;

    @media (max-width: 600px) {
      flex-direction: column;
    }
  }

  .admin-id-pill, .sync-status-pill {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 8px 14px;
    display: flex;
    align-items: center;
    gap: 10px;

    mat-icon { font-size: 20px; color: var(--primary); }

    .pill-lbl {
      display: block;
      font-family: var(--font-mono);
      font-size: 0.65rem;
      font-weight: 700;
      color: var(--neutral-400);
    }
    strong {
      font-size: 0.8125rem;
      color: var(--secondary);
    }
  }

  .dot-indicator.green {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background-color: #10b981;
  }

  /* Subnav Toolbar */
  .admin-tabs-toolbar {
    padding: 6px 14px;
    margin-bottom: 20px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .tabs-group {
    display: flex;
    gap: 4px;
    overflow-x: auto;
  }

  .admin-tab {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: transparent;
    border: none;
    padding: 8px 12px;
    border-radius: 6px;
    font-family: var(--font-body);
    font-size: 0.8125rem;
    font-weight: 500;
    color: var(--neutral-600);
    cursor: pointer;
    white-space: nowrap;

    mat-icon { font-size: 16px; width: 16px; height: 16px; }

    &.active {
      background: #fdf2f4;
      color: var(--primary);
      font-weight: 600;
    }
  }

  .tab-state-pill {
    background: var(--primary);
    color: #ffffff;
    font-family: var(--font-mono);
    font-size: 0.65rem;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 4px;
  }

  .tab-count-pill {
    background: #e2e8f0;
    color: #334155;
    font-family: var(--font-mono);
    font-size: 0.65rem;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 4px;
  }

  .feed-controls {
    display: flex;
    gap: 6px;
  }

  /* Top 4 KPI Metrics */
  .admin-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
    margin-bottom: 20px;

    @media (max-width: 1024px) {
      grid-template-columns: repeat(2, 1fr);
    }
    @media (max-width: 550px) {
      grid-template-columns: 1fr;
    }
  }

  .kpi-metric-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 18px 20px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .kpi-sub {
    font-family: var(--font-mono);
    font-size: 0.65rem;
    font-weight: 700;
    color: var(--neutral-400);
    display: block;
    margin-bottom: 2px;
  }

  .kpi-title {
    font-size: 0.8125rem;
    color: var(--secondary);
    display: block;
    margin-bottom: 6px;
  }

  .kpi-val-row {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }

  .kpi-huge {
    font-family: var(--font-headline);
    font-size: 1.875rem;
    font-weight: 800;
    color: var(--secondary);
    line-height: 1;
  }

  .trend-badge {
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    color: #10b981;
    font-weight: 600;
  }

  .pending-hint {
    font-size: 0.725rem;
    color: #d97706;
    font-weight: 500;
  }

  .active-rate {
    font-size: 0.725rem;
    color: var(--neutral-500);
  }

  .emergency-badge {
    font-size: 0.725rem;
    color: #ef4444;
    font-weight: 600;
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
    &.coral { background: #fdf2f4; color: var(--primary); }
  }

  .kpi-progress-circle {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    border: 3px solid var(--primary);
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    font-weight: 700;
    color: var(--primary);
  }

  /* Quick Actions Bar */
  .quick-actions-bar {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
    margin-bottom: 24px;

    @media (max-width: 1024px) {
      grid-template-columns: repeat(2, 1fr);
    }
    @media (max-width: 550px) {
      grid-template-columns: 1fr;
    }
  }

  .trigger-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 14px 16px;
    display: flex;
    align-items: center;
    gap: 12px;
    cursor: pointer;
    transition: all 0.15s ease;
    // Rendered as a <button> for keyboard access: reset the UA button styling
    // and keep the card's left-aligned text.
    width: 100%;
    text-align: left;
    font: inherit;
    color: inherit;

    &:hover {
      border-color: #cbd5e1;
      transform: translateY(-1px);
    }

    &:focus-visible {
      outline: 2px solid #ba342e;
      outline-offset: 2px;
    }

    .trigger-icon {
      width: 36px;
      height: 36px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;

      mat-icon { font-size: 18px; }

      &.red { background: #fdf2f4; color: var(--primary); }
      &.blue { background: #eff6ff; color: #2563eb; }
      &.green { background: #ecfdf5; color: #059669; }
      &.purple { background: #faf5ff; color: #7e22ce; }
    }

    .trigger-text {
      flex: 1;
      display: flex;
      flex-direction: column;

      strong { font-size: 0.8125rem; color: var(--secondary); }
      span { font-size: 0.725rem; color: var(--neutral-500); }
    }

    .title-with-badge {
      display: flex;
      align-items: center;
      gap: 6px;

      .badge-count {
        background: var(--primary);
        color: #ffffff;
        font-family: var(--font-mono);
        font-size: 0.65rem;
        font-weight: 700;
        padding: 1px 5px;
        border-radius: 4px;
      }
    }

    .trigger-arrow {
      font-size: 18px;
      color: #94a3b8;
    }
  }

  /* Panels Grid (60% / 40%) */
  .admin-panels-grid {
    display: grid;
    grid-template-columns: 1fr 380px;
    gap: 24px;
    margin-bottom: 24px;
    align-items: start;

    @media (max-width: 1024px) {
      grid-template-columns: 1fr;
    }
  }

  .table-panel, .log-panel {
    padding: 24px;
  }

  .panel-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 18px;
  }

  .panel-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
    flex-wrap: wrap;
  }

  .panel-icon { font-size: 20px; }

  .panel-title {
    font-size: 1rem;
    font-weight: 700;
    margin: 0;
  }

  .panel-subtitle {
    font-size: 0.775rem;
    color: var(--neutral-500);
    margin: 0;
    line-height: 1.4;
  }

  /* Table */
  .table-responsive {
    overflow-x: auto;
  }

  .approvals-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.775rem;

    th {
      text-align: left;
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      font-weight: 700;
      color: var(--neutral-500);
      padding: 10px 12px;
      border-bottom: 1px solid #e2e8f0;
      background: #f8fafc;
    }

    td {
      padding: 12px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
    }
  }

  .club-cell {
    display: flex;
    align-items: center;
    gap: 10px;

    .club-icon-sq {
      width: 28px;
      height: 28px;
      border-radius: 6px;
      background: #eff6ff;
      color: #2563eb;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      mat-icon { font-size: 16px; }
    }

    .c-name { display: block; font-size: 0.8125rem; color: var(--secondary); }
    .c-code { font-family: var(--font-mono); font-size: 0.6875rem; color: var(--neutral-400); }
  }

  .pres-cell {
    display: flex;
    align-items: center;
    gap: 8px;

    .pres-avatar {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      object-fit: cover;
    }

    .pres-dept { display: block; font-size: 0.7rem; color: var(--neutral-500); }
  }

  .cat-pill {
    background: #f1f5f9;
    color: #475569;
    padding: 2px 7px;
    border-radius: 4px;
    font-family: var(--font-mono);
    font-size: 0.6875rem;
  }

  .date-cell {
    font-family: var(--font-mono);
    color: var(--neutral-600);
  }

  .file-link {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--primary);
    text-decoration: none;
    font-family: var(--font-mono);
    font-size: 0.7rem;

    mat-icon { font-size: 14px; }
    &:hover { text-decoration: underline; }
  }

  .actions-cell {
    display: flex;
    gap: 6px;

    .btn-approve {
      border: 1px solid #a7f3d0;
      background: #ecfdf5;
      color: #059669;
      border-radius: 6px;
      width: 28px;
      height: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      mat-icon { font-size: 16px; }
      &:hover { background: #d1fae5; }
    }

    .btn-reject {
      border: 1px solid #fecaca;
      background: #fef2f2;
      color: #dc2626;
      border-radius: 6px;
      width: 28px;
      height: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      mat-icon { font-size: 16px; }
      &:hover { background: #fee2e2; }
    }
  }

  .table-pagination {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 14px;
    font-size: 0.75rem;
    color: var(--neutral-500);

    .pag-buttons {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .page-num-pill {
      font-family: var(--font-mono);
      font-weight: 600;
    }
  }

  /* Audit Log */
  .audit-stream-list {
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin-bottom: 20px;
  }

  .audit-item {
    display: flex;
    gap: 10px;
    border-bottom: 1px solid #f1f5f9;
    padding-bottom: 12px;

    &:last-child { border-bottom: none; padding-bottom: 0; }
  }

  .audit-icon-col {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;

    mat-icon { font-size: 16px; }

    &.security { background: #fef2f2; color: #dc2626; }
    &.governance { background: #eff6ff; color: #2563eb; }
    &.broadcast { background: #fff1f2; color: var(--primary); }
    &.iam { background: #faf5ff; color: #7e22ce; }
  }

  .audit-content {
    flex: 1;

    .audit-top-line {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 2px;

      .audit-title { font-size: 0.8125rem; color: var(--secondary); }
      .audit-time { font-family: var(--font-mono); font-size: 0.6875rem; color: var(--neutral-400); }
    }

    .audit-detail {
      font-size: 0.75rem;
      line-height: 1.4;
      color: var(--neutral-600);
      margin: 0 0 6px 0;
    }

    .audit-meta-row {
      display: flex;
      align-items: center;
      gap: 8px;

      .audit-badge {
        font-family: var(--font-mono);
        font-size: 0.625rem;
        font-weight: 700;
        padding: 1px 6px;
        border-radius: 3px;

        &.security { background: #fef2f2; color: #dc2626; }
        &.governance { background: #eff6ff; color: #2563eb; }
        &.broadcast { background: #fff1f2; color: var(--primary); }
        &.iam { background: #faf5ff; color: #7e22ce; }
      }

      .audit-actor {
        font-family: var(--font-mono);
        font-size: 0.6875rem;
        color: var(--neutral-500);
      }
    }
  }

  .log-footer {
    border-top: 1px solid #f1f5f9;
    padding-top: 14px;
    .w-full { width: 100%; }
  }

  .empty-cell {
    text-align: center;
    color: var(--neutral-500);
    padding: 24px 12px;
  }

  .broadcast-panel {
    padding: 20px 24px;
    margin-bottom: 24px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 4px;

    input, select, textarea {
      font: inherit;
      padding: 8px 10px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background: #ffffff;
    }
  }

  .field-label {
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    font-weight: 700;
    color: var(--neutral-500);
  }

  .broadcast-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }

  .reject-row td { background: #fef2f2; }

  .reject-form {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;

    input {
      flex: 1;
      min-width: 220px;
      font: inherit;
      padding: 6px 10px;
      border: 1px solid #fecaca;
      border-radius: 6px;
    }
  }

  .role-select {
    font: inherit;
    padding: 4px 8px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #ffffff;
  }

  .btn-approve:disabled, .btn-reject:disabled { opacity: 0.5; cursor: not-allowed; }

  .text-crimson { color: var(--primary); }
  `]
})

export class AdminComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly admin = inject(AdminService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly tab = signal<'overview' | 'users'>('overview');
  readonly stats = signal<AdminStatsDto | null>(null);
  readonly refreshedAt = signal<Date | null>(null);

  readonly pending = signal<Club[]>([]);
  readonly pendingTotal = signal(0);
  readonly pendingPage = signal(1);
  readonly pendingPages = signal(1);
  /** The club whose rejection reason is being typed, and the club a decision is in flight for. */
  readonly rejecting = signal<Club | null>(null);
  readonly rejectReason = signal('');
  readonly acting = signal<string | null>(null);

  readonly audit = signal<AuditLog[]>([]);
  readonly auditPage = signal(1);
  readonly auditPages = signal(1);

  readonly users = signal<User[]>([]);
  readonly usersTotal = signal(0);
  readonly usersPage = signal(1);
  readonly usersPages = signal(1);

  readonly showBroadcast = signal(false);
  readonly broadcasting = signal(false);
  readonly broadcastForm = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    content: ['', [Validators.required, Validators.maxLength(10000)]],
    type: this.fb.nonNullable.control<'global' | 'emergency'>('global'),
  });

  ngOnInit(): void {
    void this.refresh();
  }

  /** Re-reads everything on screen. Each failure is reported once; nothing is shown as current that was not read. */
  async refresh(): Promise<void> {
    const reads: Promise<void>[] = [this.loadStats(), this.loadPending(this.pendingPage()), this.loadAudit(1)];
    if (this.tab() === 'users') reads.push(this.loadUsers(this.usersPage()));
    const failed = (await Promise.allSettled(reads)).filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (failed.length > 0) {
      this.toast.error('Could not refresh the console', apiErrorMessage(failed[0]!.reason, 'The server could not be reached.'));
      return;
    }
    this.refreshedAt.set(new Date());
  }

  private async loadStats(): Promise<void> {
    this.stats.set(await this.admin.getStats());
  }

  private async loadPending(page: number): Promise<void> {
    const res = await this.admin.getPendingClubs(page);
    this.pending.set(res.data);
    this.pendingTotal.set(res.total);
    this.pendingPage.set(res.page);
    this.pendingPages.set(Math.max(1, res.totalPages));
  }

  private async loadAudit(page: number): Promise<void> {
    const res = await this.admin.getAudit(page);
    this.audit.update(current => (page === 1 ? res.data : [...current, ...res.data]));
    this.auditPage.set(res.page);
    this.auditPages.set(Math.max(1, res.totalPages));
  }

  private async loadUsers(page: number): Promise<void> {
    const res = await this.admin.getUsers(page);
    this.users.set(res.data);
    this.usersTotal.set(res.total);
    this.usersPage.set(res.page);
    this.usersPages.set(Math.max(1, res.totalPages));
  }

  /** Runs a read the user asked for; a failure is a toast, never an unhandled rejection. */
  private async read(load: () => Promise<void>, what: string): Promise<void> {
    try {
      await load();
    } catch (err) {
      this.toast.error(`Could not load ${what}`, apiErrorMessage(err, 'The server could not be reached.'));
    }
  }

  goPending(page: number): Promise<void> {
    return this.read(() => this.loadPending(page), 'club applications');
  }

  goUsers(page: number): Promise<void> {
    return this.read(() => this.loadUsers(page), 'users');
  }

  loadMoreAudit(): Promise<void> {
    return this.read(() => this.loadAudit(this.auditPage() + 1), 'the audit log');
  }

  async openUsers(): Promise<void> {
    this.tab.set('users');
    await this.goUsers(this.usersPage());
  }

  approveClub(club: Club): Promise<void> {
    return this.decide(club, 'approved');
  }

  startReject(club: Club): void {
    this.rejecting.set(club);
    this.rejectReason.set('');
  }

  cancelReject(): void {
    this.rejecting.set(null);
  }

  /** The server refuses a rejection without a reason, so the UI does not send one. */
  async confirmReject(): Promise<void> {
    const club = this.rejecting();
    const reason = this.rejectReason().trim();
    if (!club || !reason) return;
    await this.decide(club, 'rejected', reason);
  }

  private async decide(club: Club, status: 'approved' | 'rejected', reason?: string): Promise<void> {
    if (this.acting()) return;
    this.acting.set(club.id);
    try {
      await this.admin.decideClub(club.id, status, reason);
    } catch (err) {
      this.toast.error(`Could not ${status === 'approved' ? 'approve' : 'reject'} ${club.name}`, apiErrorMessage(err));
      return;
    } finally {
      this.acting.set(null);
    }
    this.pending.update(list => list.filter(c => c.id !== club.id));
    this.pendingTotal.update(n => Math.max(0, n - 1));
    this.stats.update(s => (s ? { ...s, pendingClubs: Math.max(0, s.pendingClubs - 1) } : s));
    if (this.rejecting()?.id === club.id) this.rejecting.set(null);
    this.toast.success(
      status === 'approved' ? 'Club approved' : 'Club rejected',
      status === 'approved' ? `${club.name} is live and its creator is now its president.` : `${club.name} was returned to its creator with your reason.`,
    );
    // The decision wrote an audit entry. The decision itself already succeeded, so a failed re-read is not reported.
    await this.loadAudit(1).catch(() => undefined);
  }

  async changeRole(user: User, select: HTMLSelectElement): Promise<void> {
    const role = select.value as StoredRole;
    if (role === user.role) return;
    try {
      const updated = await this.admin.setUserRole(user.id, role);
      this.users.update(list => list.map(u => (u.id === updated.id ? updated : u)));
      this.toast.success('Role updated', `${updated.firstName} ${updated.lastName} is now ${role}.`);
      await this.loadAudit(1).catch(() => undefined);
    } catch (err) {
      select.value = user.role; // the control returns to what the server still holds
      this.toast.error('Could not change the role', apiErrorMessage(err));
    }
  }

  toggleBroadcast(): void {
    this.showBroadcast.update(open => !open);
  }

  async sendBroadcast(): Promise<void> {
    if (this.broadcastForm.invalid || this.broadcasting()) {
      this.broadcastForm.markAllAsTouched();
      return;
    }
    this.broadcasting.set(true);
    try {
      await this.admin.broadcast(this.broadcastForm.getRawValue());
    } catch (err) {
      this.toast.error('Could not send the broadcast', apiErrorMessage(err));
      return;
    } finally {
      this.broadcasting.set(false);
    }
    this.broadcastForm.reset();
    this.showBroadcast.set(false);
    this.toast.success('Broadcast sent', 'Published as an announcement and delivered to every user in-app.');
    await this.loadAudit(1).catch(() => undefined);
  }

  async exportCsv(kind: 'users' | 'events'): Promise<void> {
    try {
      downloadFile(await this.admin.exportCsv(kind), `${kind}.csv`, 'text/csv');
    } catch (err) {
      this.toast.error(`Could not export ${kind}`, apiErrorMessage(err));
      return;
    }
    this.toast.success('Export ready', `${kind}.csv was downloaded.`);
  }
}
