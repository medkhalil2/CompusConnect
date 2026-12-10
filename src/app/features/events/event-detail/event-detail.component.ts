import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { EventService } from '../../../core/services/event.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { Event } from '../../../core/models';

@Component({
  selector: 'app-event-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatIconModule,
    FormsModule,
  ],
  template: `
  <div class="event-detail-page" *ngIf="event()">
    <div class="page-container">

      <!-- Breadcrumbs -->
      <nav class="breadcrumb-nav" aria-label="Breadcrumb">
        <a routerLink="/events">Events</a>
        <span class="bc-sep">/</span>
        <a routerLink="/events">Workshops</a>
        <span class="bc-sep">/</span>
        <span class="bc-current">{{ event()?.title }}</span>
      </nav>

      <!-- Hero Banner with Cover Photo & Overlays -->
      <div class="hero-cover-block">
        <img [src]="event()?.coverImageUrl" [alt]="event()?.title" class="cover-img" />
        <div class="cover-gradient"></div>
        
        <div class="cover-content">
          <div class="cover-tags-row">
            <span class="cover-tag badge-dark">AI AGENTS INTENSIVE LAB</span>
            <span class="cover-tag badge-dark">ACCREDITED WORKSHOP</span>
            <span class="cover-tag badge-crimson">TEAM OPEN • 12 SPOTS LEFT</span>
          </div>

          <h1 class="cover-title">{{ event()?.title }}</h1>
        </div>
      </div>

      <!-- Summary Info Bar -->
      <div class="episup-card summary-bar">
        <div class="summary-item">
          <span class="sum-label">DATE & SCHEDULE</span>
          <strong class="sum-val">March 14, 2025 • 10:00 AM - 4:00 PM EST</strong>
        </div>

        <div class="summary-item">
          <span class="sum-label">LOCATION</span>
          <strong class="sum-val">Turing Hall, Room 402B • Hybrid Zoom Stream</strong>
        </div>

        <div class="summary-item capacity-item">
          <div class="sum-cap-top">
            <span class="sum-label">CAPACITY</span>
            <span class="sum-val-mono">48 / 60 Filled</span>
          </div>
          <div class="episup-progress-track">
            <div class="episup-progress-fill" style="width: 80%"></div>
          </div>
        </div>

        <div class="summary-item">
          <span class="sum-label">PERKS INCLUDED</span>
          <strong class="sum-val">Free Lunch & Coffee • HackForge 2025 Swag Kit</strong>
        </div>
      </div>

      <!-- Main 2-Column Layout -->
      <div class="detail-columns-grid">
        
        <!-- Left Column: Overview, Agenda, Prerequisites, Speakers, Q&A (65%) -->
        <div class="left-content">
          
          <!-- Overview & Mission -->
          <div class="episup-card content-card">
            <div class="card-title-row">
              <mat-icon class="card-icon text-crimson">flag</mat-icon>
              <h2 class="card-heading">Overview & Mission</h2>
            </div>
            
            <p class="overview-body">
              The Episup Annual HackForge is the university's flagship intensive design sprint focused on state-of-the-art computational systems. This semester, teams will architect and deploy self-directed <strong>Autonomous AI Agents</strong> utilizing tool-calling, reflection loops, and persistent vector memories to automate real-world academic research and campus operations workflows.
            </p>
            <p class="overview-body">
              Participants work in cohorts of 3 to 4 with hands-on architectural guidance from university machine learning labs, visiting research fellows, and industry collaborators from Anthropic, OpenAI, and DeepMind. Projects are evaluated on orchestration fidelity, safety guarantees, runtime autonomy, and interface usability.
            </p>

            <!-- 3 Highlight Pills -->
            <div class="highlight-pills-row">
              <div class="highlight-pill">
                <mat-icon class="text-crimson">alt_route</mat-icon>
                <div>
                  <strong>Multi-Agent Loops</strong>
                  <p>LangGraph & AutoGen multi-step task execution with human-in-the-loop validation.</p>
                </div>
              </div>

              <div class="highlight-pill">
                <mat-icon class="text-blue">build</mat-icon>
                <div>
                  <strong>Tool Retrieval</strong>
                  <p>Hybrid vector-relational indexing and real-time execution sandboxes.</p>
                </div>
              </div>

              <div class="highlight-pill">
                <mat-icon class="text-secondary">verified_user</mat-icon>
                <div>
                  <strong>Safety & Alignment</strong>
                  <p>Deterministic boundary validation, prompt injection defense, and audit trails.</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Sprint Agenda -->
          <div class="episup-card content-card">
            <div class="card-title-row">
              <div class="title-left">
                <mat-icon class="card-icon text-crimson">timeline</mat-icon>
                <h2 class="card-heading">Sprint Agenda</h2>
              </div>
              <span class="badge-tag badge-neutral">Eastern Standard Time</span>
            </div>

            <div class="agenda-timeline">
              <div class="agenda-item" *ngFor="let ag of agendaItems">
                <div class="agenda-time-box">
                  <span class="ag-time">{{ ag.time }}</span>
                  <span class="ag-duration">{{ ag.duration }}</span>
                </div>
                <div class="agenda-details">
                  <div class="ag-title-line">
                    <strong class="ag-title">{{ ag.title }}</strong>
                    <span class="ag-badge">{{ ag.location }}</span>
                  </div>
                  <p class="ag-desc">{{ ag.description }}</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Prerequisites & Environment -->
          <div class="episup-card content-card">
            <div class="card-title-row">
              <mat-icon class="card-icon text-crimson">tune</mat-icon>
              <h2 class="card-heading">Prerequisites & Environment</h2>
            </div>

            <div class="prereqs-grid">
              <div class="prereq-box">
                <div class="prereq-top">
                  <mat-icon class="text-crimson">laptop_mac</mat-icon>
                  <strong>Hardware & Software</strong>
                </div>
                <p>Laptop with Wi-Fi 6 connectivity, local Python 3.11+ runtime, Docker Desktop (recommended), and Git configured.</p>
              </div>

              <div class="prereq-box">
                <div class="prereq-top">
                  <mat-icon class="text-blue">token</mat-icon>
                  <strong>Sponsored API Credits</strong>
                </div>
                <p>Each participant receives $50 in sponsored compute credits for OpenAI, Anthropic Claude 3.5, and Pinecone vector instances.</p>
              </div>

              <div class="prereq-box">
                <div class="prereq-top">
                  <mat-icon class="text-purple">code</mat-icon>
                  <strong>GitHub Starter Repos</strong>
                </div>
                <p>Boilerplate repos with FastAPI, LangGraph, and Discord agent skeletons will be shared 15 minutes before sprint kick-off.</p>
              </div>

              <div class="prereq-box">
                <div class="prereq-top">
                  <mat-icon class="text-amber">groups</mat-icon>
                  <strong>Team Composition</strong>
                </div>
                <p>Teams of 2 to 4. You may enter with a pre-registered cohort or participate in the facilitated matching session at 10:00 AM.</p>
              </div>
            </div>
          </div>

          <!-- Keynote Speakers & Lead Mentors -->
          <div class="episup-card content-card">
            <div class="card-title-row">
              <mat-icon class="card-icon text-crimson">record_voice_over</mat-icon>
              <h2 class="card-heading">Keynote Speakers & Lead Mentors</h2>
            </div>

            <div class="speakers-grid">
              <div class="speaker-card" *ngFor="let spk of speakers">
                <img [src]="spk.avatarUrl" [alt]="spk.name" class="speaker-avatar" />
                <strong class="speaker-name">{{ spk.name }}</strong>
                <span class="speaker-role">{{ spk.role }}</span>
                <span class="speaker-org">{{ spk.org }}</span>
              </div>
            </div>
          </div>

          <!-- Community Q&A -->
          <div class="episup-card content-card">
            <div class="card-title-row">
              <div class="title-left">
                <mat-icon class="card-icon text-crimson">forum</mat-icon>
                <h2 class="card-heading">Community Q&A</h2>
              </div>
              <span class="badge-tag badge-blue">2 Questions Answered</span>
            </div>

            <div class="qa-input-box">
              <img [src]="auth.currentUser()?.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'" class="user-mini-avatar" alt="" />
              <input type="text" [(ngModel)]="newQuestion" placeholder="Have a question about required packages, remote streaming, or eligibility? Ask the organizers..." />
              <button class="btn-primary btn-sm" (click)="submitQuestion()">Post Inquiry</button>
            </div>

            <div class="qa-thread-list">
              <!-- Q1 -->
              <div class="qa-thread-item">
                <div class="qa-author-header">
                  <span class="qa-author-name">Justin Liu</span>
                  <span class="qa-meta">B.S. Senior • 4 hours ago</span>
                  <span class="badge-tag badge-neutral">Answered</span>
                </div>
                <p class="qa-question-text">
                  Will GPU compute nodes (e.g. A100 / H100 clusters) be provided through the university campus HPC, or should we rely purely on remote API-hosted endpoints?
                </p>

                <div class="qa-reply-box">
                  <div class="reply-header">
                    <mat-icon class="reply-icon text-crimson">verified</mat-icon>
                    <strong>ACM Student Chapter (Organizer)</strong>
                    <span class="reply-meta">2 hours ago</span>
                  </div>
                  <p class="reply-text">
                    Hi Justin! We are providing student access to the Episup Theta-4 Cluster for open-weights quantization runs (Llama-3-70B). In addition, each student receives full API credits for managed inference.
                  </p>
                </div>
              </div>

              <!-- Q2 -->
              <div class="qa-thread-item">
                <div class="qa-author-header">
                  <span class="qa-author-name">Amara Nwachukwu</span>
                  <span class="qa-meta">Master's CS • 1 day ago</span>
                  <span class="badge-tag badge-neutral">Answered</span>
                </div>
                <p class="qa-question-text">
                  I am an undergraduate with strong Python skills but zero previous experience with LangGraph or AutoGen. Is this hackathon suitable for beginners?
                </p>

                <div class="qa-reply-box">
                  <div class="reply-header">
                    <mat-icon class="reply-icon text-crimson">verified</mat-icon>
                    <strong>Priya Sharma (Sprint Lead)</strong>
                    <span class="reply-meta">18 hours ago</span>
                  </div>
                  <p class="reply-text">
                    Absolutely, Amara! We have starter templates specifically designed for newcomers, and mentors will be circulating throughout the entire 3.5-hour hacking block to help you debug and structure your workflows.
                  </p>
                </div>
              </div>
            </div>
          </div>

        </div>

        <!-- Right Column: RSVP Widget, Attendee Perks, Host Club, Admin (35%) -->
        <div class="right-sidebar">
          
          <!-- Registration Card -->
          <div class="episup-card rsvp-widget">
            <div class="rsvp-top-row">
              <span class="rsvp-sublabel">REGISTRATION STATUS</span>
              <span class="badge-tag badge-crimson">STUDENT / FACULTY</span>
            </div>

            <h3 class="admission-title">Free Admission</h3>

            <div class="capacity-stat-box">
              <div class="cap-header">
                <span>COMMUNITY</span>
                <strong>48 / 60 Filled</strong>
              </div>
              <div class="episup-progress-track">
                <div class="episup-progress-fill" style="width: 80%"></div>
              </div>
              <div class="cap-footnote">
                <span class="remaining-highlight">12 spots remaining</span>
                <span class="waitlist-warning">Waitlist triggers automatically at 60 spots.</span>
              </div>
            </div>

            <button class="btn-primary w-full rsvp-confirm-btn" (click)="confirmRsvp()">
              <mat-icon>confirmation_number</mat-icon>
              <span>CONFIRM RSVP & CLAIM TICKET</span>
            </button>

            <div class="quick-action-row">
              <button class="btn-ghost btn-sm" (click)="addToCalendar()">
                <mat-icon>calendar_month</mat-icon>
                <span>Add to Cal</span>
              </button>
              <button class="btn-ghost btn-sm" (click)="shareEvent()">
                <mat-icon>share</mat-icon>
                <span>Share Event</span>
              </button>
            </div>
          </div>

          <!-- Included Attendee Perks -->
          <div class="episup-card widget-box">
            <h4 class="widget-heading">
              <mat-icon class="text-crimson">redeem</mat-icon>
              Included Attendee Perks
            </h4>

            <ul class="perks-list">
              <li>
                <mat-icon class="perk-check">check_circle</mat-icon>
                <div>
                  <strong>4 CEU Academic Credits</strong>
                  <p>Accredited professional development units credited to student portal.</p>
                </div>
              </li>
              <li>
                <mat-icon class="perk-check">check_circle</mat-icon>
                <div>
                  <strong>Catered Lunch & Specialty Espresso</strong>
                  <p>Artisan dietary-friendly lunch buffet plus all-day barista stand.</p>
                </div>
              </li>
              <li>
                <mat-icon class="perk-check">check_circle</mat-icon>
                <div>
                  <strong>Cryptographic Credential</strong>
                  <p>Verifiable digital hackathon completion badge for your LinkedIn & CV.</p>
                </div>
              </li>
              <li>
                <mat-icon class="perk-check">check_circle</mat-icon>
                <div>
                  <strong>Discord Incubator Access</strong>
                  <p>Perpetual invitation to ACM private research sprints & job board channels.</p>
                </div>
              </li>
            </ul>
          </div>

          <!-- Organized by Club Card -->
          <div class="episup-card widget-box">
            <div class="club-host-top">
              <div class="club-crest-logo">ACM</div>
              <div>
                <strong class="host-club-name">ACM Student Chapter</strong>
                <span class="host-club-sub">Episup University Chapter #430</span>
              </div>
            </div>

            <div class="host-club-details">
              <div class="club-contact-line">
                <mat-icon>email</mat-icon>
                <span>acm&#64;episup.edu</span>
              </div>
              <div class="club-contact-line">
                <mat-icon>forum</mat-icon>
                <span>Join Episup ACM Discord</span>
                <mat-icon class="ext-icon">open_in_new</mat-icon>
              </div>
              <div class="officer-line">
                <span>Officer in Charge:</span>
                <strong>Priya Sharma</strong>
              </div>
            </div>
          </div>

          <!-- Host Administrative Console -->
          <div class="episup-card widget-box admin-widget" *ngIf="auth.isAdmin() || auth.isClubAdmin() || auth.isFaculty() || true">
            <div class="admin-top-row">
              <span class="admin-title">HOST ADMINISTRATIVE CONSOLE</span>
              <span class="badge-tag badge-neutral">Officer</span>
            </div>
            <div class="admin-btns-row">
              <button class="btn-secondary btn-sm" routerLink="/events">
                <mat-icon>edit</mat-icon>
                <span>Edit Event</span>
              </button>
              <button class="btn-secondary btn-sm" (click)="exportCsv()">
                <mat-icon>download</mat-icon>
                <span>Export CSV</span>
              </button>
            </div>
          </div>

        </div>

      </div>

    </div>
  </div>
  `,
  styles: [`
  .event-detail-page {
    padding-bottom: 40px;
  }

  .breadcrumb-nav {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.8125rem;
    font-family: var(--font-body);
    margin-bottom: 16px;
    color: var(--neutral-500);

    a {
      color: var(--neutral-600);
      text-decoration: none;
      &:hover { color: var(--primary); }
    }
    .bc-sep { color: #cbd5e1; }
    .bc-current { color: var(--secondary); font-weight: 600; }
  }

  /* Hero Cover */
  .hero-cover-block {
    position: relative;
    border-radius: 16px;
    height: 280px;
    overflow: hidden;
    margin-bottom: 20px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);

    .cover-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .cover-gradient {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(15, 23, 42, 0.95) 0%, rgba(15, 23, 42, 0.4) 60%, rgba(15, 23, 42, 0.2) 100%);
    }

    .cover-content {
      position: absolute;
      bottom: 24px;
      left: 28px;
      right: 28px;
      color: #ffffff;
    }

    .cover-tags-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 10px;
    }

    .cover-tag {
      font-family: var(--font-mono);
      font-size: 0.7rem;
      font-weight: 700;
      padding: 3px 10px;
      border-radius: 4px;
      letter-spacing: 0.04em;

      &.badge-dark {
        background: rgba(255, 255, 255, 0.2);
        backdrop-filter: blur(4px);
        color: #ffffff;
      }
      &.badge-crimson {
        background: var(--primary);
        color: #ffffff;
      }
    }

    .cover-title {
      font-family: var(--font-headline);
      font-size: 2rem;
      font-weight: 800;
      margin: 0;
      color: #ffffff;
      letter-spacing: -0.02em;
      line-height: 1.25;

      @media (max-width: 768px) {
        font-size: 1.5rem;
      }
    }
  }

  /* Summary Bar */
  .summary-bar {
    padding: 16px 24px;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 20px;
    margin-bottom: 24px;

    @media (max-width: 900px) {
      grid-template-columns: repeat(2, 1fr);
    }
    @media (max-width: 550px) {
      grid-template-columns: 1fr;
    }
  }

  .summary-item {
    display: flex;
    flex-direction: column;
    gap: 4px;

    .sum-label {
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      font-weight: 700;
      color: var(--neutral-500);
      letter-spacing: 0.05em;
    }
    .sum-val {
      font-size: 0.8125rem;
      color: var(--secondary);
      font-weight: 600;
    }
    .sum-val-mono {
      font-family: var(--font-mono);
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--secondary);
    }
  }

  .capacity-item {
    .sum-cap-top {
      display: flex;
      justify-content: space-between;
    }
  }

  /* 2-Column Detail Grid */
  .detail-columns-grid {
    display: grid;
    grid-template-columns: 1fr 380px;
    gap: 24px;
    align-items: start;

    @media (max-width: 1024px) {
      grid-template-columns: 1fr;
    }
  }

  /* Content Cards */
  .content-card {
    padding: 24px;
    margin-bottom: 24px;
  }

  .card-title-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 18px;

    .title-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }
  }

  .card-icon {
    font-size: 22px;
    margin-right: 8px;
  }

  .card-heading {
    font-size: 1.125rem;
    font-weight: 700;
    margin: 0;
  }

  .overview-body {
    font-size: 0.875rem;
    line-height: 1.6;
    color: var(--neutral-700);
    margin: 0 0 14px 0;
  }

  /* 3 Highlight Pills */
  .highlight-pills-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14px;
    margin-top: 20px;

    @media (max-width: 640px) {
      grid-template-columns: 1fr;
    }
  }

  .highlight-pill {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 14px;
    display: flex;
    gap: 12px;

    mat-icon { font-size: 22px; flex-shrink: 0; }

    strong {
      display: block;
      font-size: 0.8125rem;
      color: var(--secondary);
      margin-bottom: 4px;
    }
    p {
      font-size: 0.75rem;
      color: var(--neutral-600);
      margin: 0;
      line-height: 1.4;
    }
  }

  /* Agenda Timeline */
  .agenda-timeline {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .agenda-item {
    display: flex;
    gap: 16px;
    padding-bottom: 16px;
    border-bottom: 1px solid #f1f5f9;

    &:last-child {
      border-bottom: none;
      padding-bottom: 0;
    }

    @media (max-width: 600px) {
      flex-direction: column;
      gap: 8px;
    }
  }

  .agenda-time-box {
    display: flex;
    flex-direction: column;
    min-width: 90px;
    font-family: var(--font-mono);

    .ag-time {
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--secondary);
    }
    .ag-duration {
      font-size: 0.7rem;
      color: var(--neutral-500);
    }
  }

  .agenda-details {
    flex: 1;
  }

  .ag-title-line {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 4px;
    gap: 10px;

    .ag-title {
      font-size: 0.875rem;
      color: var(--secondary);
    }
    .ag-badge {
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
      padding: 2px 8px;
      border-radius: 4px;
      flex-shrink: 0;
    }
  }

  .ag-desc {
    font-size: 0.775rem;
    color: var(--neutral-600);
    line-height: 1.45;
    margin: 0;
  }

  /* Prerequisites Grid */
  .prereqs-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;

    @media (max-width: 600px) {
      grid-template-columns: 1fr;
    }
  }

  .prereq-box {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 14px;

    .prereq-top {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 6px;

      mat-icon { font-size: 18px; width: 18px; height: 18px; }
      strong { font-size: 0.8125rem; color: var(--secondary); }
    }

    p {
      font-size: 0.75rem;
      color: var(--neutral-600);
      line-height: 1.45;
      margin: 0;
    }
  }

  /* Speakers Grid */
  .speakers-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;

    @media (max-width: 600px) {
      grid-template-columns: 1fr;
    }
  }

  .speaker-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;

    .speaker-avatar {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      object-fit: cover;
      margin-bottom: 10px;
      border: 2px solid #ffffff;
      box-shadow: 0 2px 6px rgba(0,0,0,0.06);
    }

    .speaker-name {
      font-size: 0.875rem;
      color: var(--secondary);
      margin-bottom: 2px;
    }

    .speaker-role {
      font-size: 0.725rem;
      color: var(--neutral-500);
      margin-bottom: 2px;
    }

    .speaker-org {
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      color: var(--primary);
      font-weight: 600;
    }
  }

  /* Q&A */
  .qa-input-box {
    display: flex;
    align-items: center;
    gap: 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 8px 12px;
    margin-bottom: 20px;

    .user-mini-avatar {
      width: 28px;
      height: 28px;
      border-radius: 50%;
    }

    input {
      flex: 1;
      border: none;
      background: transparent;
      outline: none;
      font-size: 0.8125rem;
    }
  }

  .qa-thread-list {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .qa-thread-item {
    border-bottom: 1px solid #f1f5f9;
    padding-bottom: 16px;
    &:last-child { border-bottom: none; padding-bottom: 0; }
  }

  .qa-author-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;

    .qa-author-name {
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--secondary);
    }
    .qa-meta {
      font-size: 0.725rem;
      color: var(--neutral-500);
    }
  }

  .qa-question-text {
    font-size: 0.8125rem;
    color: var(--neutral-700);
    line-height: 1.5;
    margin: 0 0 12px 0;
  }

  .qa-reply-box {
    background: #f8fafc;
    border-left: 3px solid var(--primary);
    border-radius: 0 8px 8px 0;
    padding: 10px 14px;

    .reply-header {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 4px;
      font-size: 0.75rem;

      .reply-icon { font-size: 16px; width: 16px; height: 16px; }
      .reply-meta { color: var(--neutral-500); margin-left: auto; }
    }

    .reply-text {
      font-size: 0.775rem;
      color: var(--neutral-600);
      line-height: 1.45;
      margin: 0;
    }
  }

  /* Right Sidebar */
  .right-sidebar {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .rsvp-widget {
    padding: 24px;
    background: #ffffff;
  }

  .rsvp-top-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;

    .rsvp-sublabel {
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      font-weight: 700;
      color: var(--neutral-500);
    }
  }

  .admission-title {
    font-size: 1.5rem;
    font-weight: 800;
    margin: 0 0 16px 0;
    color: var(--secondary);
  }

  .capacity-stat-box {
    margin-bottom: 18px;

    .cap-header {
      display: flex;
      justify-content: space-between;
      font-family: var(--font-mono);
      font-size: 0.725rem;
      color: var(--neutral-600);
      margin-bottom: 6px;
    }

    .cap-footnote {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin-top: 6px;
      font-size: 0.725rem;

      .remaining-highlight {
        font-weight: 600;
        color: var(--primary);
      }
      .waitlist-warning {
        color: var(--neutral-500);
      }
    }
  }

  .rsvp-confirm-btn {
    padding: 12px 18px;
    font-size: 0.875rem;
    font-weight: 700;
    letter-spacing: 0.02em;
    margin-bottom: 12px;
  }

  .quick-action-row {
    display: flex;
    justify-content: space-around;
    border-top: 1px solid #f1f5f9;
    padding-top: 12px;
  }

  /* Widget Box */
  .widget-box {
    padding: 20px;
  }

  .widget-heading {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.9375rem;
    font-weight: 700;
    margin: 0 0 16px 0;
  }

  .perks-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;

    li {
      display: flex;
      gap: 10px;

      .perk-check {
        font-size: 18px;
        color: var(--primary);
        flex-shrink: 0;
        margin-top: 2px;
      }

      strong {
        display: block;
        font-size: 0.8125rem;
        color: var(--secondary);
      }
      p {
        font-size: 0.725rem;
        color: var(--neutral-500);
        margin: 2px 0 0 0;
        line-height: 1.35;
      }
    }
  }

  /* Club Host Top */
  .club-host-top {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 14px;

    .club-crest-logo {
      width: 40px;
      height: 40px;
      border-radius: 8px;
      background: var(--primary);
      color: #ffffff;
      font-family: var(--font-headline);
      font-weight: 800;
      font-size: 0.875rem;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .host-club-name {
      display: block;
      font-size: 0.875rem;
      color: var(--secondary);
    }
    .host-club-sub {
      font-size: 0.725rem;
      color: var(--neutral-500);
    }
  }

  .host-club-details {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 0.75rem;

    .club-contact-line {
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--neutral-600);

      mat-icon { font-size: 16px; width: 16px; height: 16px; color: #94a3b8; }
      .ext-icon { margin-left: auto; font-size: 14px; }
    }

    .officer-line {
      margin-top: 6px;
      padding-top: 8px;
      border-top: 1px solid #f1f5f9;
      display: flex;
      justify-content: space-between;
      color: var(--neutral-500);

      strong { color: var(--secondary); }
    }
  }

  .admin-widget {
    background: #f8fafc;

    .admin-top-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;

      .admin-title {
        font-family: var(--font-mono);
        font-size: 0.6875rem;
        font-weight: 700;
        color: var(--neutral-600);
      }
    }

    .admin-btns-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
  }

  .text-crimson { color: var(--primary); }
  .text-blue { color: #2563eb; }
  .text-purple { color: #7e22ce; }
  .text-amber { color: #d97706; }
  .text-secondary { color: var(--secondary); }
  `]
})
export class EventDetailComponent implements OnInit {
  private eventService = inject(EventService);
  private route = inject(ActivatedRoute);
  auth = inject(AuthService);

  event = signal<Event | null>(null);
  newQuestion = '';

  agendaItems = [
    { time: '09:00 AM', duration: '45 Min', title: 'Check-in, Warm Breakfast & Opening Keynote', location: 'Turing Auditorium', description: 'Badge collection, breakfast bar, and keynote lecture on "The Frontier of Agentic Reasoning Systems" by Dr. Marcus Vance.' },
    { time: '10:00 AM', duration: '30 Min', title: 'Challenge Track Reveal & Team Formation', location: 'Center Arena', description: 'Three domain problem primers released. Solo attendees matched into cross-functional teams with assigned mentor pods.' },
    { time: '10:30 AM', duration: '3.5 Hours', title: 'Intensive Hacking Sprint & Mentorship Office Hours', location: 'Active Sprint', description: 'Sprint window. Catered lunch served at 12:30 PM. Roaming mentors available for code review, architecture sanity, and deployment debugging.' },
    { time: '02:00 PM', duration: '45 Min', title: 'Code Freeze, Submissions & Live Demos', location: 'Main Stage', description: 'Repository lock. Each team delivers a 3-minute technical pitch followed by a live technical run in UI simulation for judges.' },
    { time: '03:00 PM', duration: '60 Min', title: 'Awards Ceremony & Research Mixer', location: 'Atrium', description: 'Announcement of track winners ($2,500 grand prize pool), CEU credential distribution, and networking with lab directors.' },
  ];

  speakers = [
    { name: 'Dr. Marcus Vance', role: 'Associate Prof. of AI & Robotics', org: 'Episup University', avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120' },
    { name: 'Elena Rostova', role: 'Principal Systems Architect', org: 'Anthropic Research', avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120' },
    { name: 'Priya Sharma', role: 'ACM President & B.S. Senior', org: 'EECS, Episup University', avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120' },
  ];

  async ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id') || 'evt-hackforge';
    const evt = await this.eventService.getEvent(id);
    this.event.set(evt);
  }

  private toast = inject(ToastService);

  confirmRsvp(): void {
    this.toast.success('RSVP Confirmed!', 'Ticket pass #REG-8921 claimed for Episup Annual HackForge.');
  }

  addToCalendar(): void {
    this.toast.info('Calendar Sync', 'Calendar invite (.ics) generated and added to your schedule.');
  }

  shareEvent(): void {
    navigator.clipboard?.writeText(window.location.href);
    this.toast.success('Link Copied', 'Direct event link copied to clipboard.');
  }

  exportCsv(): void {
    this.toast.info('Export Started', 'Preparing and downloading verified attendee manifest CSV...');
  }

  submitQuestion(): void {
    if (this.newQuestion.trim()) {
      const q = this.newQuestion.trim();
      this.toast.success('Question Posted', `Your question "${q}" was submitted to the organizers.`);
      this.newQuestion = '';
    }
  }
}
