import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';

@Component({
  selector: 'app-error-page',
  standalone: true,
  imports: [CommonModule, RouterModule, MatButtonModule, MatIconModule, MatCardModule],
  template: `
    <div class="error-page">
      <mat-card class="error-card">
        <div class="error-content">
          <mat-icon class="error-icon">error_outline</mat-icon>
          <h1 class="error-title">Something went wrong</h1>
          <p class="error-message">{{ errorMessage }}</p>
          
          @if (errorDetails && showDetails) {
            <details class="error-details">
              <summary>Show technical details</summary>
              <pre>{{ errorDetails }}</pre>
            </details>
          }
          
          <div class="error-actions">
            <button mat-raised-button color="primary" (click)="goHome()">
              <mat-icon>home</mat-icon>
              Go to Dashboard
            </button>
            <button mat-button (click)="retry()" [disabled]="!lastUrl">
              <mat-icon>refresh</mat-icon>
              Retry
            </button>
            <button mat-button (click)="toggleDetails()">
              <mat-icon>{{ showDetails ? 'expand_less' : 'expand_more' }}</mat-icon>
              {{ showDetails ? 'Hide' : 'Show' }} Details
            </button>
          </div>
        </div>
      </mat-card>
    </div>
  `,
  styles: [`
    .error-page {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background-color: var(--bg-page);
    }

    .error-card {
      max-width: 560px;
      width: 100%;
    }

    .error-content {
      text-align: center;
      padding: 8px 0;
    }

    .error-icon {
      font-size: 64px;
      width: 64px;
      height: 64px;
      color: var(--error);
      margin-bottom: 16px;
    }

    .error-title {
      font-family: var(--font-headline);
      font-size: 1.75rem;
      font-weight: 600;
      color: var(--secondary);
      margin: 0 0 12px;
    }

    .error-message {
      font-family: var(--font-body);
      font-size: 1rem;
      color: var(--neutral-600);
      margin: 0 0 24px;
      line-height: 1.5;
    }

    .error-details {
      text-align: left;
      margin: 24px 0;
      border: 1px solid var(--border-subtle);
      border-radius: 8px;
      background: var(--neutral-50);

      summary {
        cursor: pointer;
        padding: 12px 16px;
        font-weight: 500;
        color: var(--neutral-700);
        font-family: var(--font-body);
      }

      pre {
        margin: 0;
        padding: 16px;
        font-family: var(--font-mono);
        font-size: 0.75rem;
        line-height: 1.5;
        color: var(--neutral-700);
        background: var(--neutral-100);
        border-radius: 0 0 8px 8px;
        overflow-x: auto;
        white-space: pre-wrap;
        word-break: break-word;
      }
    }

    .error-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      justify-content: center;
      margin-top: 8px;
    }

    @media (max-width: 480px) {
      .error-page {
        padding: 16px;
      }
      
      .error-title {
        font-size: 1.5rem;
      }
    }
  `]
})
export class ErrorPageComponent {
  private router = inject(Router);
  
  errorMessage = 'An unexpected error occurred. Please try again.';
  errorDetails = '';
  showDetails = false;
  lastUrl = '';

  constructor() {
    const navigation = this.router.getCurrentNavigation();
    const state = navigation?.extras?.state as { error?: { message?: string; stack?: string; details?: unknown; timestamp?: string } } | undefined;
    
    if (state?.error) {
      this.errorMessage = state.error.message || this.errorMessage;
      this.errorDetails = JSON.stringify({
        message: state.error.message,
        stack: state.error.stack,
        details: state.error.details,
        timestamp: state.error.timestamp || new Date().toISOString()
      }, null, 2);
    }

    // Store last successful URL for retry
    this.lastUrl = sessionStorage.getItem('lastValidUrl') || '';
  }

  goHome(): void {
    this.router.navigate(['/dashboard']);
  }

  retry(): void {
    if (this.lastUrl) {
      this.router.navigateByUrl(this.lastUrl);
    } else {
      this.goHome();
    }
  }

  toggleDetails(): void {
    this.showDetails = !this.showDetails;
  }
}