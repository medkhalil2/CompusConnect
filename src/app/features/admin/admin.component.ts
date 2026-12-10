import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MOCK_ADMIN_CLUB_APPROVALS, MOCK_ADMIN_AUDIT_LOGS, AdminClubApproval, AdminAuditLog } from '../../core/services/mock-data';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatIconModule,
  ],
  template: `
  <div class="admin-page">
    <div class="page-container">
      
      <!-- Top Institutional Governance Header -->
      <div class="admin-header-row">
        <div>
          <div class="governance-pills">
            <span class="badge-tag badge-blue">INSTITUTIONAL GOVERNANCE</span>
            <span class="badge-tag badge-neutral">Node: campus-core-ap1</span>
            <span class="badge-tag badge-crimson">LEVEL-4 CLEARANCE</span>
          </div>
          <h1 class="page-title">University Administration & Moderation Console</h1>
          <p class="page-subtitle">
            Comprehensive surveillance, authorization governance, and academic safety workflows for Episup University campus nodes.
          </p>
        </div>

        <div class="admin-meta-col">
          <div class="admin-id-pill">
            <mat-icon>shield</mat-icon>
            <div>
              <span class="pill-lbl">System Administrator</span>
              <strong>ID: #EP-AD-0922</strong>
            </div>
          </div>
          <div class="sync-status-pill">
            <span class="dot-indicator green"></span>
            <div>
              <span class="pill-lbl">REGISTRY SYNC</span>
              <strong>Today, 14:38:12 UTC</strong>
            </div>
          </div>
        </div>
      </div>

      <!-- Admin Subnav Tabs Bar -->
      <div class="episup-card admin-tabs-toolbar">
        <div class="tabs-group">
          <button class="admin-tab active">
            <mat-icon>dashboard</mat-icon>
            <span>Overview</span>
            <span class="tab-state-pill">Active</span>
          </button>
          <button class="admin-tab">
            <mat-icon>event_note</mat-icon>
            <span>Events Moderation</span>
            <span class="tab-count-pill">7</span>
          </button>
          <button class="admin-tab">
            <mat-icon>verified</mat-icon>
            <span>Club Approvals</span>
            <span class="tab-count-pill">6</span>
          </button>
          <button class="admin-tab">
            <mat-icon>manage_accounts</mat-icon>
            <span>User Management</span>
          </button>
          <button class="admin-tab">
            <mat-icon>campaign</mat-icon>
            <span>Announcer</span>
          </button>
        </div>

        <div class="feed-controls">
          <button class="btn-ghost btn-sm">
            <mat-icon>filter_list</mat-icon>
            <span>Filter View</span>
          </button>
          <button class="btn-ghost btn-sm" (click)="refreshFeed()">
            <mat-icon>sync</mat-icon>
            <span>Refresh Feed</span>
          </button>
        </div>
      </div>

      <!-- Top 4 KPI Metrics -->
      <section class="admin-kpi-grid">
        <!-- KPI 1 -->
        <div class="kpi-metric-card">
          <div class="kpi-main">
            <span class="kpi-sub">ACTIVE LIFECYCLE</span>
            <strong class="kpi-title">Total Active Events</strong>
            <div class="kpi-val-row">
              <span class="kpi-huge">48</span>
              <span class="trend-badge positive">+12% this month</span>
            </div>
          </div>
          <div class="kpi-icon-pill blue">
            <mat-icon>calendar_month</mat-icon>
          </div>
        </div>

        <!-- KPI 2 -->
        <div class="kpi-metric-card">
          <div class="kpi-main">
            <span class="kpi-sub">CHARTER ORGANIZATIONS</span>
            <strong class="kpi-title">Registered Student Clubs</strong>
            <div class="kpi-val-row">
              <span class="kpi-huge">124</span>
              <span class="pending-hint">6 pending review</span>
            </div>
          </div>
          <div class="kpi-progress-circle">
            <span>95%</span>
          </div>
        </div>

        <!-- KPI 3 -->
        <div class="kpi-metric-card">
          <div class="kpi-main">
            <span class="kpi-sub">CREDENTIAL POOL</span>
            <strong class="kpi-title">Verified Campus Users</strong>
            <div class="kpi-val-row">
              <span class="kpi-huge">8,420</span>
              <span class="active-rate">94% active student rate</span>
            </div>
          </div>
          <div class="kpi-icon-pill purple">
            <mat-icon>badge</mat-icon>
          </div>
        </div>

        <!-- KPI 4 -->
        <div class="kpi-metric-card">
          <div class="kpi-main">
            <span class="kpi-sub">DISPATCH FEEDS</span>
            <strong class="kpi-title">Broadcast Alerts</strong>
            <div class="kpi-val-row">
              <span class="kpi-huge">32</span>
              <span class="emergency-badge">3 emergency pinned</span>
            </div>
          </div>
          <div class="kpi-icon-pill coral">
            <mat-icon>warning</mat-icon>
          </div>
        </div>
      </section>

      <!-- Quick Administrative Action Triggers -->
      <section class="quick-actions-bar">
        <button type="button" class="trigger-card" (click)="triggerAction('broadcast')">
          <div class="trigger-icon red">
            <mat-icon>campaign</mat-icon>
          </div>
          <div class="trigger-text">
            <strong>Broadcast Campus Alert</strong>
            <span>SMS, Push & Email...</span>
          </div>
          <mat-icon class="trigger-arrow">arrow_forward</mat-icon>
        </button>

        <button type="button" class="trigger-card" (click)="triggerAction('charters')">
          <div class="trigger-icon blue">
            <mat-icon>verified</mat-icon>
          </div>
          <div class="trigger-text">
            <div class="title-with-badge">
              <strong>Approve Pending Charters</strong>
              <span class="badge-count">6</span>
            </div>
            <span>Batch validate statutory...</span>
          </div>
          <mat-icon class="trigger-arrow">arrow_forward</mat-icon>
        </button>

        <button type="button" class="trigger-card" (click)="triggerAction('export')">
          <div class="trigger-icon green">
            <mat-icon>download</mat-icon>
          </div>
          <div class="trigger-text">
            <strong>Export Event Attendance</strong>
            <span>CSV/XLSX compilations...</span>
          </div>
          <mat-icon class="trigger-arrow">arrow_forward</mat-icon>
        </button>

        <button type="button" class="trigger-card" (click)="triggerAction('audit')">
          <div class="trigger-icon purple">
            <mat-icon>security</mat-icon>
          </div>
          <div class="trigger-text">
            <strong>Audit Permissions</strong>
            <span>Verify 2FA & roles...</span>
          </div>
          <mat-icon class="trigger-arrow">arrow_forward</mat-icon>
        </button>
      </section>

      <!-- Main Two Panels (60% Approvals Table, 40% Platform Audit Log) -->
      <div class="admin-panels-grid">
        
        <!-- Left: Recent Club Applications & Approvals -->
        <div class="episup-card table-panel">
          <div class="panel-header">
            <div>
              <div class="panel-title-row">
                <mat-icon class="panel-icon text-crimson">fact_check</mat-icon>
                <h3 class="panel-title">Recent Club Applications & Approvals</h3>
                <span class="badge-tag badge-crimson">6 PENDING REVIEW</span>
              </div>
              <p class="panel-subtitle">Reviewing statutory filings, charter criteria, and faculty sponsor endorsements for 2024-2025.</p>
            </div>
            <button class="btn-ghost btn-sm" aria-label="Filter approvals">
              <mat-icon>filter_list</mat-icon>
            </button>
          </div>

          <!-- Table -->
          <div class="table-responsive">
            <table class="approvals-table">
              <thead>
                <tr>
                  <th>CLUB NAME</th>
                  <th>PROPOSED PRESIDENT</th>
                  <th>CATEGORY</th>
                  <th>SUBMISSION DATE</th>
                  <th>CONSTITUTION</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of approvalsList">
                  <td class="club-cell">
                    <div class="club-icon-sq">
                      <mat-icon>groups</mat-icon>
                    </div>
                    <div>
                      <strong class="c-name">{{ item.name }}</strong>
                      <span class="c-code">{{ item.regCode }}</span>
                    </div>
                  </td>
                  <td class="pres-cell">
                    <img [src]="item.presidentAvatar" [alt]="item.presidentName" class="pres-avatar" />
                    <div>
                      <strong>{{ item.presidentName }}</strong>
                      <span class="pres-dept">{{ item.presidentDept }}</span>
                    </div>
                  </td>
                  <td>
                    <span class="cat-pill">{{ item.category }}</span>
                  </td>
                  <td class="date-cell">{{ item.submissionDate }}</td>
                  <td>
                    <a href="javascript:void(0)" class="file-link">
                      <mat-icon>description</mat-icon>
                      <span>{{ item.constitutionFile }}</span>
                    </a>
                  </td>
                  <td class="actions-cell">
                    <button class="btn-approve" (click)="approveClub(item)" title="Approve">
                      <mat-icon>check</mat-icon>
                    </button>
                    <button class="btn-reject" (click)="rejectClub(item)" title="Reject">
                      <mat-icon>close</mat-icon>
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Table Pagination Footer -->
          <div class="table-pagination">
            <span class="pag-records">Showing 4 of 6 pending charter records</span>
            <div class="pag-buttons">
              <button class="btn-ghost btn-sm">Previous</button>
              <span class="page-num-pill">Page 1 of 2</span>
              <button class="btn-ghost btn-sm">Next</button>
            </div>
          </div>
        </div>

        <!-- Right: Platform Audit Log Live Stream -->
        <div class="episup-card log-panel">
          <div class="panel-header">
            <div>
              <div class="panel-title-row">
                <mat-icon class="panel-icon text-crimson">sensors</mat-icon>
                <h3 class="panel-title">Platform Audit Log</h3>
                <span class="badge-tag badge-blue">LIVE STREAM</span>
              </div>
              <p class="panel-subtitle">Real-time tamper-proof trail of access grants, moderation penalties, and node configurations.</p>
            </div>
          </div>

          <div class="audit-stream-list">
            <div class="audit-item" *ngFor="let log of auditLogs">
              <div class="audit-icon-col" [ngClass]="log.type">
                <mat-icon *ngIf="log.type === 'security'">gpp_bad</mat-icon>
                <mat-icon *ngIf="log.type === 'governance'">task_alt</mat-icon>
                <mat-icon *ngIf="log.type === 'broadcast'">campaign</mat-icon>
                <mat-icon *ngIf="log.type === 'iam'">vpn_key</mat-icon>
              </div>
              <div class="audit-content">
                <div class="audit-top-line">
                  <strong class="audit-title">{{ log.title }}</strong>
                  <span class="audit-time">{{ log.timeAgo }}</span>
                </div>
                <p class="audit-detail">{{ log.detail }}</p>
                <div class="audit-meta-row">
                  <span class="audit-badge" [ngClass]="log.type">{{ log.badge }}</span>
                  <span class="audit-actor">{{ log.actor }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="log-footer">
            <button class="btn-secondary w-full" (click)="viewFullAudit()">
              <mat-icon>history</mat-icon>
              <span>View Detailed Audit Journal</span>
            </button>
          </div>
        </div>

      </div>

      <!-- Bottom Database & Microservices Status Bar -->
      <section class="system-status-bar">
        <div class="status-left">
          <span class="status-dot green"></span>
          <strong class="status-title">Institutional Database & Microservices Integrity</strong>
          <span class="status-meta">PostgreSQL Cluster v16.4 | Redis Cache Hit 99.8% | LDAP Synchronizer Active</span>
        </div>
        <div class="status-right">
          <span class="metric-item">Server Latency: <strong>18ms</strong></span>
          <span class="metric-item">Up-time: <strong>99.98%</strong></span>
          <button class="btn-ghost btn-sm" (click)="openDiagnostics()">Diagnostics</button>
        </div>
      </section>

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

  /* Status Bar */
  .system-status-bar {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 12px 18px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.75rem;
    color: var(--neutral-600);

    @media (max-width: 800px) {
      flex-direction: column;
      gap: 10px;
      align-items: flex-start;
    }
  }

  .status-left {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;

    .status-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background-color: #10b981;
    }

    .status-title { color: var(--secondary); }
    .status-meta { font-family: var(--font-mono); color: var(--neutral-500); }
  }

  .status-right {
    display: flex;
    align-items: center;
    gap: 14px;

    .metric-item {
      font-family: var(--font-mono);
      strong { color: var(--secondary); }
    }
  }

  .text-crimson { color: var(--primary); }
  `]
})
export class AdminComponent {
  approvalsList: AdminClubApproval[] = MOCK_ADMIN_CLUB_APPROVALS;
  auditLogs: AdminAuditLog[] = MOCK_ADMIN_AUDIT_LOGS;

  approveClub(item: AdminClubApproval): void {
    item.status = 'approved';
    alert(`Charter ratified for ${item.name}!`);
    this.approvalsList = this.approvalsList.filter(a => a.id !== item.id);
  }

  rejectClub(item: AdminClubApproval): void {
    item.status = 'rejected';
    alert(`Charter filing for ${item.name} rejected.`);
    this.approvalsList = this.approvalsList.filter(a => a.id !== item.id);
  }

  triggerAction(type: string): void {
    if (type === 'broadcast') alert('Emergency broadcast dispatcher opened.');
    if (type === 'charters') alert('Batch charter approval modal opened.');
    if (type === 'export') alert('Exporting event attendance reports in XLSX format...');
    if (type === 'audit') alert('Running automated 2FA & IAM privilege audit scan...');
  }

  refreshFeed(): void {
    alert('Platform feed refreshed. All node telemetry current.');
  }

  viewFullAudit(): void {
    alert('Opening tamper-proof system audit journal...');
  }

  openDiagnostics(): void {
    alert('System Diagnostics: Latency 18ms, DB Read/Write IOPS nominal, Zero errors in trailing 1,000 requests.');
  }
}
