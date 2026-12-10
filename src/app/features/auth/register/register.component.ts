import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { AuthService } from '../../../core/services/auth.service';
import { UserRole } from '../../../core/models';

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
    MatSelectModule,
    MatProgressSpinnerModule,
    MatDividerModule,
    MatCheckboxModule,
  ],
  template: `
  <div class="auth-page">
    <mat-card class="auth-card" appearance="outlined">
      <mat-card-content>
        <!-- Brand Header -->
        <div class="auth-header">
          <div class="brand-icon">
            <mat-icon>school</mat-icon>
          </div>
          <h1>Create Account</h1>
          <p>Join CampusConnect and discover campus life</p>
        </div>

        <!-- Register Form -->
        <form [formGroup]="registerForm" (ngSubmit)="onSubmit()" class="auth-form">
          <div class="form-row">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>First Name</mat-label>
              <input matInput formControlName="firstName" required autocomplete="given-name">
              <mat-icon matPrefix>person</mat-icon>
              @if (registerForm.get('firstName')?.hasError('required')) {
                <mat-error>First name is required</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Last Name</mat-label>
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
            <mat-label>Confirm Password</mat-label>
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

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>I am a...</mat-label>
            <mat-select formControlName="role" required>
              <mat-option value="student">
                <mat-icon>person</mat-icon>
                Student
              </mat-option>
              <mat-option value="club_admin">
                <mat-icon>groups</mat-icon>
                Club Organizer
              </mat-option>
              <mat-option value="faculty">
                <mat-icon>school</mat-icon>
                Faculty/Staff
              </mat-option>
            </mat-select>
            <mat-icon matPrefix>badge</mat-icon>
            @if (registerForm.get('role')?.hasError('required')) {
              <mat-error>Please select a role</mat-error>
            }
          </mat-form-field>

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
            <span *ngIf="!loading()">Create Account</span>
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
  .auth-page {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: #f9fafb;
  }

  .auth-card {
    width: 100%;
    max-width: 480px;
    padding: 32px;
  }

  .auth-header {
    text-align: center;
    margin-bottom: 24px;
  }

  .brand-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 64px;
    height: 64px;
    border-radius: 16px;
    background: linear-gradient(135deg, #BA342E 0%, #c22b23 100%);
    color: white;
    margin-bottom: 16px;
  }

  .brand-icon mat-icon {
    font-size: 32px;
    width: 32px;
    height: 32px;
  }

  .auth-header h1 {
    margin: 0 0 8px;
    font-size: 1.75rem;
    font-weight: 700;
    color: #1f2937;
  }

  .auth-header p {
    margin: 0;
    color: #6b7280;
    font-size: 1rem;
  }

  .auth-form {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .form-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }

  .full-width {
    width: 100%;
  }

  .error-inline {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #ef4444;
    font-size: 0.75rem;
    margin-top: -8px;
  }

  .error-inline mat-icon {
    font-size: 16px;
    width: 16px;
    height: 16px;
  }

  .terms-checkbox {
    margin-top: 8px;
  }

  .terms-checkbox mat-checkbox {
    font-size: 0.8125rem;
  }

  .terms-checkbox a {
    color: #BA342E;
    text-decoration: none;
  }

  .terms-checkbox a:hover {
    text-decoration: underline;
  }

  .error-message {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px;
    background: #fef2f1;
    border: 1px solid #fecaca;
    border-radius: 8px;
    color: #991b1b;
    font-size: 0.875rem;
  }

  .error-message mat-icon {
    font-size: 20px;
    width: 20px;
    height: 20px;
    flex-shrink: 0;
  }

  .submit-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    height: 48px;
    font-size: 1rem;
    font-weight: 600;
    margin-top: 8px;
  }

  .submit-btn mat-spinner {
    margin-right: 8px;
  }

  .login-link {
    text-align: center;
    margin: 16px 0 0;
    font-size: 0.875rem;
    color: #6b7280;
  }

  .login-link a {
    color: #BA342E;
    font-weight: 600;
    text-decoration: none;
  }

  .login-link a:hover {
    text-decoration: underline;
  }

  @media (max-width: 480px) {
    .auth-card {
      padding: 24px 16px;
    }

    .form-row {
      grid-template-columns: 1fr;
    }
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
      role: ['student' as UserRole, Validators.required],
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