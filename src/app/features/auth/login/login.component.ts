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
  <div class="auth-wrapper">
    <div class="auth-container">

      <!-- Poster panel -->
      <div class="poster-panel">
        <img src="https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200" alt="" class="poster-img" (error)="$any($event.target).remove()" />
        <div class="poster-scrim"></div>
        <div class="poster-content">
          <span class="ay-pill">AY {{ academicYear }}</span>
          <div class="poster-bottom">
            <p class="poster-kicker">Episup University</p>
            <h2 class="poster-title">Your campus,<br /><em class="hot">in one place</em></h2>
            <p class="poster-mission">
              Student life, leadership and campus events for registered students, club executives and faculty.
            </p>
            <ul class="poster-features">
              <li><mat-icon>groups</mat-icon><span>Student clubs and memberships</span></li>
              <li><mat-icon>confirmation_number</mat-icon><span>One-click RSVP with a ticket code</span></li>
              <li><mat-icon>dynamic_feed</mat-icon><span>Announcements from your clubs and faculty</span></li>
            </ul>
          </div>
        </div>
      </div>

      <!-- Form panel -->
      <div class="form-panel">
        <nav class="form-tabs" aria-label="Account">
          <span class="form-tab active" aria-current="page">Sign in</span>
          <a class="form-tab" routerLink="/auth/register">Create account</a>
        </nav>

        <div class="form-headings">
          <h1 class="welcome-heading">Welcome <em class="hot">back</em></h1>
          <p class="welcome-sub">
            Sign in with your Episup University credentials to manage your calendar and campus memberships.
          </p>
        </div>

        <div class="demo-personas-box" *ngIf="demoLogin" data-testid="demo-personas">
          <div class="demo-box-header">
            <strong class="box-label">One-click demo personas</strong>
            <span class="pass-hint">Password: the seed's SEED_DEMO_PASSWORD</span>
          </div>

          <div class="personas-grid">
            <button type="button" class="persona-btn" [class.active]="selectedRole === 'student'" (click)="selectRole('student')">
              <div class="persona-top">
                <mat-icon>school</mat-icon>
                <strong>Student</strong>
                <span class="active-badge" *ngIf="selectedRole === 'student'">Active</span>
              </div>
              <span class="persona-email">student&#64;episup.edu</span>
            </button>

            <button type="button" class="persona-btn" [class.active]="selectedRole === 'club_admin'" (click)="selectRole('club_admin')">
              <div class="persona-top">
                <mat-icon>groups</mat-icon>
                <strong>Club Admin</strong>
                <span class="active-badge" *ngIf="selectedRole === 'club_admin'">Active</span>
              </div>
              <span class="persona-email">president&#64;episup.edu</span>
            </button>

            <button type="button" class="persona-btn" [class.active]="selectedRole === 'faculty'" (click)="selectRole('faculty')">
              <div class="persona-top">
                <mat-icon>psychology</mat-icon>
                <strong>Faculty</strong>
                <span class="active-badge" *ngIf="selectedRole === 'faculty'">Active</span>
              </div>
              <span class="persona-email">faculty&#64;episup.edu</span>
            </button>

            <button type="button" class="persona-btn" [class.active]="selectedRole === 'admin'" (click)="selectRole('admin')">
              <div class="persona-top">
                <mat-icon>admin_panel_settings</mat-icon>
                <strong>Univ. Admin</strong>
                <span class="active-badge" *ngIf="selectedRole === 'admin'">Active</span>
              </div>
              <span class="persona-email">admin&#64;episup.edu</span>
            </button>
          </div>

          <div class="selected-profile-bar">
            <span>Selected profile: <strong>{{ currentProfileText }}</strong></span>
          </div>
        </div>

        <form class="auth-fields-form" (ngSubmit)="handleLogin()">
          <div class="form-group">
            <label for="emailInput">Institutional email</label>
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

          <div class="form-group">
            <label for="passwordInput">Password</label>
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

          <div class="remember-row">
            <label class="checkbox-label">
              <input type="checkbox" [(ngModel)]="rememberMe" name="rememberMe" />
              <span>Remember this workstation</span>
            </label>
          </div>

          <button type="submit" class="btn-primary w-full submit-cta">
            <span>Sign in to CampusConnect</span>
            <mat-icon>arrow_forward</mat-icon>
          </button>
        </form>

        <div class="form-footer-info">
          <div class="security-meta">
            <mat-icon>lock_clock</mat-icon>
            <span>Without "Remember this workstation", closing the browser signs you out.</span>
          </div>
          <span>Need assistance? <a href="mailto:support&#64;episup.edu">support&#64;episup.edu</a></span>
        </div>
      </div>

    </div>
  </div>
  `,
  styles: [`
  :host { display: block; color: var(--ink); }
  .hot { color: var(--hot); font-style: normal; }

  .auth-wrapper {
    min-height: calc(100vh - 120px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 32px 20px;
    background: var(--bg-page);
  }

  .auth-container {
    max-width: 1160px;
    width: 100%;
    background: var(--bg-card);
    border: 1px solid var(--line);
    border-radius: 12px;
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
    overflow: hidden;
  }

  /* Poster panel */
  .poster-panel {
    position: relative;
    min-height: 560px;
    background: #2a1218;
    overflow: hidden;
  }
  .poster-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .poster-scrim {
    position: absolute; inset: 0;
    background: linear-gradient(180deg, rgba(18,11,13,.15) 20%, rgba(18,11,13,.92));
  }
  .poster-content {
    position: relative;
    height: 100%;
    padding: 28px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .ay-pill {
    align-self: flex-start;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--ink);
    background: rgba(18, 11, 13, .7);
    border: 1px solid var(--line);
    padding: 4px 10px;
    border-radius: 999px;
  }
  .poster-kicker { margin: 0 0 10px; font-size: 0.875rem; color: var(--ink); }
  .poster-title {
    font-family: var(--font-display);
    font-weight: 800;
    text-transform: uppercase;
    line-height: .86;
    font-size: clamp(48px, 5vw, 72px);
    color: var(--ink);
    margin: 0 0 16px;
  }
  .poster-mission { margin: 0 0 18px; font-size: 0.9375rem; line-height: 1.5; color: var(--ink); }
  .poster-features {
    list-style: none; margin: 0; padding: 14px 0 0;
    border-top: 1px solid var(--line);
    display: flex; flex-direction: column; gap: 10px;
    li { display: flex; align-items: center; gap: 10px; font-size: 0.875rem; color: var(--ink); }
    mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--hot); }
  }

  /* Form panel */
  .form-panel {
    padding: 36px 44px;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .form-tabs {
    display: flex;
    gap: 22px;
    margin-bottom: 24px;
    border-bottom: 1px solid var(--line);

    .form-tab {
      padding: 8px 0 10px;
      min-height: 32px;
      font-size: 0.9375rem;
      font-weight: 600;
      color: var(--mute);
      text-decoration: none;
      border-bottom: 2px solid transparent;
      margin-bottom: -1px;
      transition: color .15s ease, border-color .15s ease;
      &:hover { color: var(--ink); }
      &.active { color: var(--ink); border-bottom-color: var(--hot); }
    }
  }

  .form-headings { margin-bottom: 22px; }
  .welcome-heading {
    font-family: var(--font-display);
    font-weight: 800;
    text-transform: uppercase;
    line-height: .86;
    font-size: clamp(48px, 6vw, 80px);
    color: var(--ink);
    margin: 0 0 14px;
  }
  .welcome-sub { font-size: 0.9375rem; color: var(--mute); margin: 0; line-height: 1.5; max-width: 52ch; }

  /* Personas */
  .demo-personas-box {
    background: var(--bg-page);
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 14px;
    margin-bottom: 22px;

    .demo-box-header {
      display: flex; flex-wrap: wrap; gap: 4px 12px;
      justify-content: space-between; align-items: center;
      margin-bottom: 12px;
      .box-label { font-size: 0.875rem; color: var(--ink); }
      .pass-hint { font-size: 0.75rem; color: var(--mute); }
    }

    .personas-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      margin-bottom: 12px;
      @media (max-width: 500px) { grid-template-columns: 1fr; }
    }

    .persona-btn {
      background: var(--bg-card);
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 10px 12px;
      min-height: 52px;
      text-align: left;
      cursor: pointer;
      color: var(--ink);
      transition: background-color .15s ease, border-color .15s ease;

      .persona-top {
        display: flex; align-items: center; gap: 8px; margin-bottom: 2px;
        mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--mute); }
        strong { font-size: 0.875rem; color: var(--ink); }
      }
      .persona-email { font-size: 0.75rem; color: var(--mute); display: block; overflow-wrap: anywhere; }
      .active-badge {
        margin-left: auto;
        font-size: 0.75rem; font-weight: 600;
        background: var(--burgundy); color: #fff;
        padding: 1px 8px; border-radius: 999px;
      }
      &:hover { border-color: var(--hot); }
      &:focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }
      &.active {
        border-color: var(--hot);
        .persona-top mat-icon { color: var(--hot); }
      }
    }

    .selected-profile-bar {
      font-size: 0.8125rem;
      color: var(--mute);
      border-top: 1px solid var(--line);
      padding-top: 10px;
      strong { color: var(--ink); }
    }
  }

  /* Fields */
  .auth-fields-form { display: flex; flex-direction: column; gap: 16px; margin-bottom: 8px; }
  .form-group {
    display: flex; flex-direction: column; gap: 6px;
    label { font-size: 0.875rem; font-weight: 600; color: var(--ink); }

    .input-icon-wrap {
      display: flex; align-items: center; gap: 10px;
      background: var(--bg-page);
      border: 1px solid var(--border-strong, rgba(246,238,236,.28));
      border-radius: 10px;
      padding: 0 12px;
      min-height: 46px;
      transition: border-color .15s ease;
      &:focus-within { border-color: var(--hot); }

      .at-symbol { font-weight: 700; color: var(--mute); }
      .field-icon { font-size: 18px; width: 18px; height: 18px; color: var(--mute); }

      input {
        border: none; outline: none; background: transparent;
        flex: 1; min-width: 0;
        font: inherit; font-size: 0.9375rem;
        color: var(--ink);
        padding: 10px 0;
        &::placeholder { color: var(--mute); }
      }

      .eye-toggle {
        border: none; background: transparent; color: var(--mute);
        cursor: pointer; padding: 0; width: 32px; height: 32px;
        display: flex; align-items: center; justify-content: center;
        &:hover { color: var(--ink); }
        &:focus-visible { outline: 2px solid var(--hot); border-radius: 6px; }
        mat-icon { font-size: 20px; width: 20px; height: 20px; }
      }
    }
  }

  .remember-row {
    font-size: 0.875rem;
    .checkbox-label {
      display: flex; align-items: center; gap: 8px; min-height: 32px;
      color: var(--ink); cursor: pointer;
      input { accent-color: var(--burgundy); width: 16px; height: 16px; }
    }
  }

  .submit-cta {
    display: flex; align-items: center; justify-content: center; gap: 8px;
    min-height: 48px; padding: 12px;
    font-size: 0.9375rem; font-weight: 700;
    margin-top: 4px;
  }

  .form-footer-info {
    border-top: 1px solid var(--line);
    margin-top: 20px; padding-top: 14px;
    display: flex; flex-direction: column; gap: 6px;
    font-size: 0.8125rem; color: var(--mute);
    .security-meta {
      display: flex; align-items: flex-start; gap: 6px;
      mat-icon { font-size: 16px; width: 16px; height: 16px; flex-shrink: 0; margin-top: 1px; }
    }
    a { color: var(--ink); text-decoration: underline; text-decoration-color: var(--hot); text-underline-offset: 3px; }
  }

  .w-full { width: 100%; }

  @media (max-width: 1000px) {
    .auth-container { grid-template-columns: 1fr; max-width: 640px; }
    .poster-panel { display: none; }
  }
  @media (max-width: 600px) {
    .auth-wrapper { padding: 16px 12px; }
    .form-panel { padding: 24px 18px; }
    .welcome-heading { font-size: 48px; }
  }
  @media (prefers-reduced-motion: reduce) {
    * { transition: none !important; }
  }
  `]
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private snackBar = inject(MatSnackBar);

  /** The demo accounts hint is a development aid; the environment decides whether it ships. */
  readonly demoLogin = environment.features.demoLogin;

  /** The academic year in progress, assuming it starts in August (`2026-2027` from August 2026 to July 2027). */
  readonly academicYear = (() => {
    const now = new Date();
    const start = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
    return `${start}-${start + 1}`;
  })();

  email = '';
  password = '';
  rememberMe = true;
  showPassword = false;
  selectedRole: UserRole = 'student';

  rolesMeta: Record<UserRole, { profile: string; email: string }> = {
    student: { profile: 'Priya Sharma (Student)', email: 'student@episup.edu' },
    club_admin: { profile: 'Elena Rostova (Student, club president)', email: 'president@episup.edu' },
    faculty: { profile: 'Dr. Marcus Vance (Faculty)', email: 'faculty@episup.edu' },
    admin: { profile: 'Dr. R. Martinez (Administrator)', email: 'admin@episup.edu' },
  };

  get currentProfileText(): string {
    return this.rolesMeta[this.selectedRole].profile;
  }

  /** Fills the account's email. Its password is whatever SEED_DEMO_PASSWORD was when the server was seeded. */
  selectRole(role: UserRole): void {
    this.selectedRole = role;
    this.email = this.rolesMeta[role].email;
    this.password = '';
  }

  async handleLogin(): Promise<void> {
    // The grey "••••••••" in an empty password box is only a placeholder; the server rejects an empty password
    // as a validation error, so say what is missing instead.
    if (!this.email.trim() || !this.password) {
      this.snackBar.open(this.email.trim() ? 'Enter your password' : 'Enter your email', 'OK', { duration: 5000 });
      return;
    }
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
}
