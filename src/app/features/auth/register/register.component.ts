import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatProgressSpinnerModule,
    MatDividerModule,
    MatCheckboxModule,
  ],
  template: `
  <div class="auth-page">
    <mat-card class="auth-card" appearance="outlined">
      <mat-card-content>
        <div class="auth-tabs">
          <a class="auth-tab" routerLink="/auth/login">Sign in</a>
          <span class="auth-tab active" aria-current="page">Create account</span>
        </div>

        <div class="auth-header">
          <h1>Join <em class="hot">CampusConnect</em></h1>
          <p>Create an account to discover clubs and events on campus.</p>
        </div>

        <!-- Register Form -->
        <form [formGroup]="registerForm" (ngSubmit)="onSubmit()" class="auth-form">
          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>First name</mat-label>
              <input matInput formControlName="firstName" required autocomplete="given-name">
              <mat-icon matPrefix>person</mat-icon>
              @if (registerForm.get('firstName')?.hasError('required')) {
                <mat-error>First name is required</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Last name</mat-label>
              <input matInput formControlName="lastName" required autocomplete="family-name">
              <mat-icon matPrefix>person</mat-icon>
              @if (registerForm.get('lastName')?.hasError('required')) {
                <mat-error>Last name is required</mat-error>
              }
            </mat-form-field>
          </div>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Email</mat-label>
            <input matInput type="email" formControlName="email" required autocomplete="email">
            <mat-icon matPrefix>email</mat-icon>
            @if (registerForm.get('email')?.hasError('required')) {
              <mat-error>Email is required</mat-error>
            }
            @if (registerForm.get('email')?.hasError('email')) {
              <mat-error>Invalid email format</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Password</mat-label>
            <input matInput [type]="hidePassword() ? 'password' : 'text'" formControlName="password" required autocomplete="new-password">
            <mat-icon matPrefix>lock</mat-icon>
            <button mat-icon-button matSuffix type="button" (click)="hidePassword.set(!hidePassword())" [attr.aria-label]="'Toggle password visibility'">
              <mat-icon>{{ hidePassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
            </button>
            @if (registerForm.get('password')?.hasError('required')) {
              <mat-error>Password is required</mat-error>
            }
            @if (registerForm.get('password')?.hasError('minlength')) {
              <mat-error>Password must be at least 8 characters</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Confirm password</mat-label>
            <input matInput [type]="hideConfirmPassword() ? 'password' : 'text'" formControlName="confirmPassword" required autocomplete="new-password">
            <mat-icon matPrefix>lock</mat-icon>
            <button mat-icon-button matSuffix type="button" (click)="hideConfirmPassword.set(!hideConfirmPassword())" [attr.aria-label]="'Toggle password visibility'">
              <mat-icon>{{ hideConfirmPassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
            </button>
            @if (registerForm.get('confirmPassword')?.hasError('required')) {
              <mat-error>Please confirm your password</mat-error>
            }
          </mat-form-field>

          @if (registerForm.hasError('passwordMismatch')) {
            <div class="error-inline">
              <mat-icon>error</mat-icon>
              <span>Passwords do not match</span>
            </div>
          }

          <div class="terms-checkbox">
            <mat-checkbox formControlName="agreeTerms" required>
              I agree to the <a href="#" target="_blank">Terms of Service</a> and <a href="#" target="_blank">Privacy Policy</a>
            </mat-checkbox>
            @if (registerForm.get('agreeTerms')?.hasError('required')) {
              <div class="error-inline">
                <mat-icon>error</mat-icon>
                <span>You must agree to the terms</span>
              </div>
            }
          </div>

          @if (error()) {
            <div class="error-message" role="alert">
              <mat-icon>error</mat-icon>
              <span>{{ error() }}</span>
            </div>
          }

          <button mat-raised-button color="primary" type="submit" class="submit-btn" [disabled]="registerForm.invalid || loading()">
            <mat-spinner diameter="20" *ngIf="loading()"></mat-spinner>
            <span *ngIf="!loading()">Create account</span>
          </button>
        </form>

        <!-- Login Link -->
        <p class="login-link">
          Already have an account? <a routerLink="/auth/login">Sign in</a>
        </p>
      </mat-card-content>
    </mat-card>
  </div>
  `,
  styles: [`
  :host { display: block; color: var(--ink); }
  .hot { color: var(--hot); font-style: normal; }

  .auth-page {
    min-height: calc(100vh - 120px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 32px 20px;
    background: var(--bg-page);
  }

  .auth-card {
    width: 100%;
    max-width: 560px;
    padding: 36px 40px;
    background: var(--bg-card);
    color: var(--ink);
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: none;
  }

  .auth-tabs {
    display: flex;
    gap: 22px;
    margin-bottom: 24px;
    border-bottom: 1px solid var(--line);
  }
  .auth-tab {
    padding: 8px 0 10px;
    min-height: 32px;
    font-size: 0.9375rem;
    font-weight: 600;
    color: var(--mute);
    text-decoration: none;
    border-bottom: 2px solid transparent;
    margin-bottom: -1px;
    transition: color .15s ease, border-color .15s ease;
  }
  .auth-tab:hover { color: var(--ink); }
  .auth-tab.active { color: var(--ink); border-bottom-color: var(--hot); }

  .auth-header { margin-bottom: 24px; }

  .auth-header h1 {
    margin: 0 0 12px;
    font-family: var(--font-display);
    font-weight: 800;
    text-transform: uppercase;
    line-height: .86;
    font-size: clamp(48px, 7vw, 68px);
    color: var(--ink);
  }

  .auth-header p {
    margin: 0;
    color: var(--mute);
    font-size: 0.9375rem;
    line-height: 1.5;
  }

  .auth-form { display: flex; flex-direction: column; gap: 6px; }

  .form-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }

  .full-width { width: 100%; }

  .error-inline {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--error);
    font-size: 0.8125rem;
    margin-bottom: 8px;
  }
  .error-inline mat-icon { font-size: 16px; width: 16px; height: 16px; }

  .terms-checkbox { margin-top: 4px; }
  .terms-checkbox mat-checkbox { font-size: 0.875rem; }
  .terms-checkbox a {
    color: var(--ink);
    text-decoration: underline;
    text-decoration-color: var(--hot);
    text-underline-offset: 3px;
  }

  .error-message {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px;
    margin: 8px 0;
    background: var(--error-bg);
    border: 1px solid var(--error-border);
    border-radius: 8px;
    color: var(--ink);
    font-size: 0.875rem;
  }
  .error-message mat-icon {
    font-size: 20px; width: 20px; height: 20px; flex-shrink: 0; color: var(--error);
  }

  .submit-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    height: 48px;
    font-size: 0.9375rem;
    font-weight: 700;
    margin-top: 12px;
    background: var(--burgundy);
    color: #fff;
  }
  .submit-btn[disabled] {
    background: rgba(246, 238, 236, .08);
    color: var(--mute);
  }
  .submit-btn mat-spinner { margin-right: 8px; }

  .login-link {
    text-align: center;
    margin: 20px 0 0;
    font-size: 0.875rem;
    color: var(--mute);
  }
  .login-link a {
    color: var(--ink);
    font-weight: 600;
    text-decoration: underline;
    text-decoration-color: var(--hot);
    text-underline-offset: 3px;
  }

  @media (max-width: 600px) {
    .auth-page { padding: 16px 12px; }
    .auth-card { padding: 24px 18px; }
    .form-row { grid-template-columns: 1fr; gap: 0; }
    .auth-header h1 { font-size: 48px; }
  }
  @media (prefers-reduced-motion: reduce) {
    * { transition: none !important; }
  }
  `],
})
export class RegisterComponent {
  auth = inject(AuthService);
  router = inject(Router);
  fb = inject(FormBuilder);

  registerForm: FormGroup;
  loading = signal(false);
  error = signal<string | null>(null);
  hidePassword = signal(true);
  hideConfirmPassword = signal(true);

  constructor() {
    this.registerForm = this.fb.group({
      firstName: ['', Validators.required],
      lastName: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
      agreeTerms: [false, Validators.requiredTrue],
    }, { validators: this.passwordMatchValidator });
  }

  passwordMatchValidator(form: FormGroup) {
    const password = form.get('password')?.value;
    const confirmPassword = form.get('confirmPassword')?.value;
    return password && confirmPassword && password !== confirmPassword ? { passwordMismatch: true } : null;
  }

  async onSubmit(): Promise<void> {
    if (this.registerForm.invalid) return;
    
    this.loading.set(true);
    this.error.set(null);
    
    try {
      // agreeTerms is UI-only; confirmPassword is forwarded so the service
      // re-checks the match server-side rather than trusting the form alone.
      const { agreeTerms: _agreeTerms, ...data } = this.registerForm.value;
      await this.auth.register(data);
      this.router.navigate(['/dashboard']);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      this.loading.set(false);
    }
  }
}