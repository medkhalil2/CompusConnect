import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../../core/services/auth.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { UserRole } from '../../../core/models';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    MatIconModule,
  ],
  template: `
  <div class="auth-split-wrapper">
    <div class="auth-container">
      
      <!-- Left Panel: Crimson Brand Gradient & Features -->
      <div class="left-brand-panel">
        <div class="brand-top-row">
          <span class="badge-pill">SSO GATE • CENTRAL AUTH</span>
          <span class="badge-pill">AY 2025-2026</span>
        </div>

        <div class="brand-crest-header">
          <div class="crest-icon-box">
            <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M18 2L4 8V17C4 25.5 10 32.5 18 34C26 32.5 32 25.5 32 17V8L18 2Z" fill="#ffffff"/>
              <path d="M18 5L7 9.8V16.5C7 23.5 11.8 29.5 18 31C24.2 29.5 29 23.5 29 16.5V9.8L18 5Z" fill="#9E1B32"/>
              <path d="M18 9L23 13H13L18 9Z" fill="#FFFFFF"/>
              <rect x="14" y="14" width="2" height="7" fill="#FFFFFF"/>
              <rect x="17" y="14" width="2" height="7" fill="#FFFFFF"/>
              <rect x="20" y="14" width="2" height="7" fill="#FFFFFF"/>
              <path d="M11 22H25V24H11V22Z" fill="#FFFFFF"/>
            </svg>
          </div>
          <div>
            <h2 class="uni-name">Episup University</h2>
            <span class="ecosystem-tag">CAMPUSCONNECT ECOSYSTEM</span>
          </div>
        </div>

        <div class="brand-quote-box">
          <blockquote class="brand-quote">
            "Your gateway to student life, leadership, and campus innovation."
          </blockquote>
          <p class="brand-mission">
            Authorized access node for registered undergraduates, postgraduates, club executives, and accredited faculty members.
          </p>
        </div>

        <!-- Campus Photo Card with Overlay -->
        <div class="campus-photo-card">
          <img src="https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=800" alt="Episup Main Quadrangle" class="campus-img" />
          <div class="photo-overlay-info">
            <span class="net-status-dot">● Network Active</span>
            <div class="photo-captions">
              <strong>Main Quadrangle & Student Union</strong>
              <span>North Campus Sector 04</span>
            </div>
          </div>
        </div>

        <!-- 3 Feature Summary Blocks -->
        <div class="brand-features-row">
          <div class="feat-box">
            <div class="feat-title">
              <mat-icon>groups</mat-icon>
              <strong>120+ Clubs</strong>
            </div>
            <p>Instant access to registered student bodies & governance.</p>
          </div>

          <div class="feat-box">
            <div class="feat-title">
              <mat-icon>confirmation_number</mat-icon>
              <strong>One-Click RSVP</strong>
            </div>
            <p>Priority passes for symposiums, hacks, and guest lectures.</p>
          </div>

          <div class="feat-box">
            <div class="feat-title">
              <mat-icon>dynamic_feed</mat-icon>
              <strong>Unified Feed</strong>
            </div>
            <p>Integrated academic alerts and student organization pulses.</p>
          </div>
        </div>

        <!-- Left Footer -->
        <div class="brand-footer-row">
          <span>Episup Directory Auth v4.19</span>
          <span class="tls-badge">
            <mat-icon>lock</mat-icon>
            256-Bit TLS Managed
          </span>
        </div>
      </div>

      <!-- Right Panel: Sign In Form & Demo Personas -->
      <div class="right-form-panel">
        
        <!-- Top Tabs & Protocol Badge -->
        <div class="form-panel-top">
          <div class="form-tabs">
            <button class="form-tab-btn active">Sign In</button>
            <button class="form-tab-btn">Create Account</button>
          </div>
          <span class="protocol-badge">
            <mat-icon>verified</mat-icon>
            EPISUP-NET-AUTH
          </span>
        </div>

        <!-- Headings -->
        <div class="form-headings">
          <h1 class="welcome-heading">Welcome back</h1>
          <p class="welcome-sub">
            Sign in with your Episup University credentials to manage your academic calendar & campus memberships.
          </p>
        </div>

        <!-- One-Click Demo Personas Box -->
        <div class="demo-personas-box" *ngIf="demoLogin" data-testid="demo-personas">
          <div class="demo-box-header">
            <div class="box-label">
              <mat-icon class="lightning-icon">bolt</mat-icon>
              <strong>ONE-CLICK DEMO PERSONAS</strong>
            </div>
            <span class="pass-hint">Pass: demo123</span>
          </div>

          <div class="personas-grid">
            <!-- Student -->
            <button 
              class="persona-btn" 
              [class.active]="selectedRole === 'student'"
              (click)="selectRole('student')"
            >
              <div class="persona-top">
                <mat-icon>school</mat-icon>
                <strong>Student</strong>
                <span class="active-badge" *ngIf="selectedRole === 'student'">Active</span>
              </div>
              <span class="persona-email">student&#64;episup.edu</span>
            </button>

            <!-- Club Admin -->
            <button 
              class="persona-btn" 
              [class.active]="selectedRole === 'club_admin'"
              (click)="selectRole('club_admin')"
            >
              <div class="persona-top">
                <mat-icon>groups</mat-icon>
                <strong>Club Admin</strong>
                <span class="active-badge" *ngIf="selectedRole === 'club_admin'">Active</span>
              </div>
              <span class="persona-email">president&#64;episup.edu</span>
            </button>

            <!-- Faculty -->
            <button 
              class="persona-btn" 
              [class.active]="selectedRole === 'faculty'"
              (click)="selectRole('faculty')"
            >
              <div class="persona-top">
                <mat-icon>psychology</mat-icon>
                <strong>Faculty</strong>
                <span class="active-badge" *ngIf="selectedRole === 'faculty'">Active</span>
              </div>
              <span class="persona-email">faculty&#64;episup.edu</span>
            </button>

            <!-- Univ. Admin -->
            <button 
              class="persona-btn" 
              [class.active]="selectedRole === 'admin'"
              (click)="selectRole('admin')"
            >
              <div class="persona-top">
                <mat-icon>admin_panel_settings</mat-icon>
                <strong>Univ. Admin</strong>
                <span class="active-badge" *ngIf="selectedRole === 'admin'">Active</span>
              </div>
              <span class="persona-email">admin&#64;episup.edu</span>
            </button>
          </div>

          <div class="selected-profile-bar">
            <span>Selected Profile: <strong>{{ currentProfileText }}</strong></span>
            <span class="clearance-pill">Clearance: {{ clearanceLevel }}</span>
          </div>
        </div>

        <!-- Sign In Form -->
        <form class="auth-fields-form" (ngSubmit)="handleLogin()">
          
          <!-- Email Field -->
          <div class="form-group">
            <div class="label-row">
              <label for="emailInput">Institutional Email</label>
              <span class="field-hint">&#64;episup.edu domain required</span>
            </div>
            <div class="input-icon-wrap">
              <span class="at-symbol">&#64;</span>
              <input 
                id="emailInput"
                type="email" 
                [(ngModel)]="email" 
                name="email"
                required 
                placeholder="student@episup.edu"
              />
            </div>
          </div>

          <!-- Password Field -->
          <div class="form-group">
            <div class="label-row">
              <label for="passwordInput">Password</label>
              <a href="javascript:void(0)" class="forgot-link">Forgot password?</a>
            </div>
            <div class="input-icon-wrap">
              <mat-icon class="field-icon">key</mat-icon>
              <input 
                id="passwordInput"
                [type]="showPassword ? 'text' : 'password'" 
                [(ngModel)]="password" 
                name="password"
                required 
                placeholder="••••••••"
              />
              <button 
                type="button" 
                class="eye-toggle" 
                (click)="showPassword = !showPassword"
                aria-label="Toggle password visibility"
              >
                <mat-icon>{{ showPassword ? 'visibility_off' : 'visibility' }}</mat-icon>
              </button>
            </div>
          </div>

          <!-- Options Row -->
          <div class="remember-row">
            <label class="checkbox-label">
              <input type="checkbox" [(ngModel)]="rememberMe" name="rememberMe" />
              <span>Remember this workstation</span>
            </label>
            <span class="two-fa-pill">
              <mat-icon>shield</mat-icon>
              2FA Enforced
            </span>
          </div>

          <!-- Primary Submit Button -->
          <button type="submit" class="btn-primary w-full submit-cta">
            <span>Sign in to CampusConnect</span>
            <mat-icon>arrow_forward</mat-icon>
          </button>
        </form>

        <!-- Divider -->
        <div class="or-divider">
          <span>INSTITUTIONAL FEDERATION</span>
        </div>

        <!-- SSO Button -->
        <button class="sso-button" (click)="handleSso()">
          <mat-icon class="shield-sso-icon">security</mat-icon>
          <span>Sign in with Episup ID (SSO / Duo 2FA)</span>
        </button>

        <!-- Right Panel Footer -->
        <div class="form-footer-info">
          <div class="security-meta">
            <mat-icon>lock_clock</mat-icon>
            <span>Episup Identity Shield • 15m session idle timeout</span>
          </div>
          <div class="support-meta">
            <span>Need assistance? support&#64;episup.edu</span>
          </div>
        </div>

      </div>

    </div>
  </div>
  `,
  styles: [`
  .auth-split-wrapper {
    min-height: calc(100vh - 120px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 30px 20px;
    background-color: var(--bg-page);
  }

  .auth-container {
    max-width: 1100px;
    width: 100%;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 16px;
    box-shadow: 0 10px 40px rgba(15, 23, 42, 0.08);
    display: grid;
    grid-template-columns: 460px 1fr;
    overflow: hidden;

    @media (max-width: 900px) {
      grid-template-columns: 1fr;
    }
  }

  /* Left Brand Panel */
  .left-brand-panel {
    background: linear-gradient(145deg, #9E1B32 0%, #7d1426 50%, #4a0d17 100%);
    color: #ffffff;
    padding: 36px 32px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;

    @media (max-width: 900px) {
      display: none;
    }
  }

  .brand-top-row {
    display: flex;
    justify-content: space-between;
    margin-bottom: 24px;

    .badge-pill {
      font-family: var(--font-mono);
      font-size: 0.65rem;
      font-weight: 700;
      color: rgba(255, 255, 255, 0.85);
      background: rgba(0, 0, 0, 0.2);
      padding: 3px 8px;
      border-radius: 4px;
      letter-spacing: 0.04em;
    }
  }

  .brand-crest-header {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 20px;

    .crest-icon-box {
      width: 44px;
      height: 44px;
    }

    .uni-name {
      font-family: var(--font-headline);
      font-size: 1.35rem;
      font-weight: 800;
      margin: 0;
      line-height: 1.1;
      color: #ffffff;
    }
    .ecosystem-tag {
      font-family: var(--font-mono);
      font-size: 0.65rem;
      letter-spacing: 0.06em;
      color: rgba(255, 255, 255, 0.7);
    }
  }

  .brand-quote-box {
    margin-bottom: 20px;

    .brand-quote {
      font-family: var(--font-headline);
      font-size: 1.05rem;
      font-weight: 700;
      line-height: 1.4;
      margin: 0 0 8px 0;
      color: #ffffff;
      padding: 0;
      border: none;
    }

    .brand-mission {
      font-size: 0.8rem;
      line-height: 1.45;
      color: rgba(255, 255, 255, 0.8);
      margin: 0;
    }
  }

  .campus-photo-card {
    position: relative;
    border-radius: 10px;
    overflow: hidden;
    height: 140px;
    margin-bottom: 20px;
    border: 1px solid rgba(255, 255, 255, 0.15);

    .campus-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .photo-overlay-info {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(15, 23, 42, 0.85) 0%, transparent 60%);
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;

      .net-status-dot {
        align-self: flex-end;
        font-family: var(--font-mono);
        font-size: 0.65rem;
        font-weight: 600;
        background: rgba(16, 185, 129, 0.9);
        color: #ffffff;
        padding: 2px 7px;
        border-radius: 4px;
      }

      .photo-captions {
        strong { display: block; font-size: 0.775rem; color: #ffffff; }
        span { font-size: 0.6875rem; color: rgba(255, 255, 255, 0.75); }
      }
    }
  }

  .brand-features-row {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 24px;

    .feat-box {
      background: rgba(0, 0, 0, 0.15);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      padding: 10px 12px;

      .feat-title {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-bottom: 2px;
        mat-icon { font-size: 16px; width: 16px; height: 16px; color: #fca5a5; }
        strong { font-size: 0.775rem; color: #ffffff; }
      }

      p {
        font-size: 0.7rem;
        color: rgba(255, 255, 255, 0.75);
        margin: 0;
        line-height: 1.35;
      }
    }
  }

  .brand-footer-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.6875rem;
    font-family: var(--font-mono);
    color: rgba(255, 255, 255, 0.6);
    border-top: 1px solid rgba(255, 255, 255, 0.15);
    padding-top: 14px;

    .tls-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      mat-icon { font-size: 12px; width: 12px; height: 12px; }
    }
  }

  /* Right Form Panel */
  .right-form-panel {
    padding: 36px 40px;
    display: flex;
    flex-direction: column;

    @media (max-width: 600px) {
      padding: 24px 20px;
    }
  }

  .form-panel-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;

    .form-tabs {
      display: flex;
      background: #f1f5f9;
      border-radius: 6px;
      padding: 2px;

      .form-tab-btn {
        border: none;
        background: transparent;
        padding: 6px 14px;
        border-radius: 5px;
        font-size: 0.8125rem;
        font-weight: 600;
        color: #64748b;
        cursor: pointer;

        &.active {
          background: #ffffff;
          color: var(--secondary);
          box-shadow: 0 1px 2px rgba(0,0,0,0.06);
        }
      }
    }

    .protocol-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-family: var(--font-mono);
      font-size: 0.6875rem;
      font-weight: 600;
      color: var(--primary);

      mat-icon { font-size: 14px; width: 14px; height: 14px; }
    }
  }

  .form-headings {
    margin-bottom: 20px;

    .welcome-heading {
      font-family: var(--font-headline);
      font-size: 1.75rem;
      font-weight: 800;
      color: var(--secondary);
      margin: 0 0 6px 0;
      letter-spacing: -0.02em;
    }

    .welcome-sub {
      font-size: 0.8125rem;
      color: var(--neutral-600);
      margin: 0;
      line-height: 1.45;
    }
  }

  /* One-Click Personas */
  .demo-personas-box {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 14px;
    margin-bottom: 20px;

    .demo-box-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;

      .box-label {
        display: flex;
        align-items: center;
        gap: 4px;
        font-family: var(--font-mono);
        font-size: 0.7rem;
        color: var(--secondary);
        .lightning-icon { font-size: 16px; width: 16px; height: 16px; color: var(--primary); }
      }

      .pass-hint {
        font-family: var(--font-mono);
        font-size: 0.6875rem;
        color: var(--neutral-500);
      }
    }

    .personas-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
      margin-bottom: 10px;

      @media (max-width: 500px) {
        grid-template-columns: 1fr;
      }
    }

    .persona-btn {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 8px 10px;
      text-align: left;
      cursor: pointer;
      transition: all 0.15s ease;

      .persona-top {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-bottom: 2px;
        mat-icon { font-size: 16px; width: 16px; height: 16px; color: #64748b; }
        strong { font-size: 0.775rem; color: var(--secondary); }
      }

      .persona-email {
        font-family: var(--font-mono);
        font-size: 0.6875rem;
        color: var(--neutral-500);
        display: block;
      }

      .active-badge {
        margin-left: auto;
        font-family: var(--font-mono);
        font-size: 0.6rem;
        font-weight: 700;
        background: #ffffff;
        color: var(--primary);
        padding: 1px 5px;
        border-radius: 3px;
      }

      &.active {
        background: var(--primary);
        border-color: var(--primary);

        .persona-top mat-icon,
        .persona-top strong,
        .persona-email {
          color: #ffffff;
        }
      }
    }

    .selected-profile-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.725rem;
      color: var(--neutral-600);
      border-top: 1px solid #e2e8f0;
      padding-top: 8px;

      strong { color: var(--secondary); }

      .clearance-pill {
        font-family: var(--font-mono);
        font-size: 0.65rem;
        font-weight: 600;
        background: #e2e8f0;
        padding: 1px 6px;
        border-radius: 3px;
      }
    }
  }

  /* Form Fields */
  .auth-fields-form {
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin-bottom: 16px;
  }

  .form-group {
    display: flex;
    flex-direction: column;
    gap: 4px;

    .label-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.775rem;
      font-weight: 600;
      color: var(--secondary);

      .field-hint {
        font-family: var(--font-mono);
        font-size: 0.6875rem;
        color: var(--neutral-400);
        font-weight: normal;
      }

      .forgot-link {
        font-size: 0.725rem;
        color: var(--primary);
        text-decoration: none;
        &:hover { text-decoration: underline; }
      }
    }

    .input-icon-wrap {
      display: flex;
      align-items: center;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 12px;
      gap: 8px;
      transition: border-color 0.15s ease;

      &:focus-within {
        border-color: var(--primary);
        box-shadow: 0 0 0 2px rgba(158, 27, 50, 0.15);
      }

      .at-symbol {
        font-family: var(--font-mono);
        font-weight: 700;
        color: #94a3b8;
      }

      .field-icon {
        font-size: 18px;
        color: #94a3b8;
      }

      input {
        border: none;
        outline: none;
        flex: 1;
        font-size: 0.85rem;
        color: var(--secondary);
      }

      .eye-toggle {
        border: none;
        background: transparent;
        color: #94a3b8;
        cursor: pointer;
        padding: 0;
        display: flex;
        align-items: center;
        &:hover { color: var(--secondary); }
        mat-icon { font-size: 18px; }
      }
    }
  }

  .remember-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.75rem;

    .checkbox-label {
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--neutral-600);
      cursor: pointer;
    }

    .two-fa-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-family: var(--font-mono);
      font-size: 0.65rem;
      font-weight: 600;
      color: #059669;

      mat-icon { font-size: 14px; width: 14px; height: 14px; }
    }
  }

  .submit-cta {
    padding: 12px;
    font-size: 0.875rem;
    font-weight: 700;
    margin-top: 6px;
  }

  /* Divider */
  .or-divider {
    position: relative;
    text-align: center;
    margin: 14px 0;

    &::before {
      content: '';
      position: absolute;
      top: 50%;
      left: 0;
      right: 0;
      height: 1px;
      background: #e2e8f0;
    }

    span {
      position: relative;
      background: #ffffff;
      padding: 0 10px;
      font-family: var(--font-mono);
      font-size: 0.65rem;
      font-weight: 700;
      color: var(--neutral-400);
      letter-spacing: 0.05em;
    }
  }

  /* SSO Button */
  .sso-button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    background: #f0f7ff;
    border: 1px solid #bfdbfe;
    border-radius: 8px;
    padding: 10px;
    font-family: var(--font-body);
    font-weight: 600;
    font-size: 0.8125rem;
    color: #1e40af;
    cursor: pointer;
    margin-bottom: 20px;
    transition: background 0.15s ease;

    mat-icon { font-size: 18px; width: 18px; height: 18px; color: #2563eb; }

    &:hover { background: #e0f2fe; }
  }

  /* Footer */
  .form-footer-info {
    border-top: 1px solid #f1f5f9;
    padding-top: 14px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 0.7rem;
    color: var(--neutral-500);

    .security-meta {
      display: flex;
      align-items: center;
      gap: 4px;
      font-family: var(--font-mono);
      mat-icon { font-size: 14px; width: 14px; height: 14px; }
    }
  }

  .w-full { width: 100%; }
  `]
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private snackBar = inject(MatSnackBar);

  /** The demo accounts hint is a development aid; the environment decides whether it ships. */
  readonly demoLogin = environment.features.demoLogin;

  email = '';
  password = '';
  rememberMe = true;
  showPassword = false;
  selectedRole: UserRole = 'student';

  rolesMeta: Record<UserRole, { profile: string; clearance: string; email: string }> = {
    student: { profile: 'Priya Sharma (Undergrad)', clearance: 'Level 1', email: 'student@episup.edu' },
    club_admin: { profile: 'Elena Rostova (President, AI Society)', clearance: 'Level 2', email: 'president@episup.edu' },
    faculty: { profile: 'Dr. Marcus Vance (Associate Prof)', clearance: 'Level 3', email: 'faculty@episup.edu' },
    admin: { profile: 'Dr. R. Martinez (Dean of Operations)', clearance: 'Level 4', email: 'admin@episup.edu' },
  };

  get currentProfileText(): string {
    return this.rolesMeta[this.selectedRole].profile;
  }

  get clearanceLevel(): string {
    return this.rolesMeta[this.selectedRole].clearance;
  }

  selectRole(role: UserRole): void {
    this.selectedRole = role;
    this.email = this.rolesMeta[role].email;
    this.password = 'demo123';
  }

  async handleLogin(): Promise<void> {
    try {
      await this.auth.login({ email: this.email, password: this.password, rememberMe: this.rememberMe });
    } catch {
      this.snackBar.open(this.auth.error() ?? 'Sign in failed', 'OK', { duration: 5000 });
      return;
    }
    // Return the user to whatever the auth guard interrupted, if anything.
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    this.router.navigateByUrl(returnUrl || '/dashboard');
  }

  handleSso(): void {
    this.snackBar.open('Single sign-on is not available.', 'OK', { duration: 5000 });
  }
}
