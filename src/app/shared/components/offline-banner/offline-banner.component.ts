import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBarModule } from '@angular/material/snack-bar';

@Component({
  selector: 'app-offline-banner',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatButtonModule, MatSnackBarModule],
  template: `
    @if (isOffline) {
      <div class="offline-banner" role="status" aria-live="polite">
        <div class="banner-content">
          <mat-icon class="banner-icon">wifi_off</mat-icon>
          <span class="banner-text">You're offline. Some features may be unavailable.</span>
          <button mat-button class="retry-btn" (click)="checkConnection()" aria-label="Retry connection">
            <mat-icon>refresh</mat-icon>
            Try Again
          </button>
        </div>
      </div>
    }
  `,
  styles: [`
    .offline-banner {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 1000;
      background: #FEF2F2;
      border-bottom: 1px solid #FECACA;
      padding: 12px 24px;
      animation: slideDown 0.3s ease-out;
    }

    @keyframes slideDown {
      from {
        transform: translateY(-100%);
        opacity: 0;
      }
      to {
        transform: translateY(0);
        opacity: 1;
      }
    }

    .banner-content {
      max-width: 1400px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }

    .banner-icon {
      color: #DC2626;
      font-size: 20px;
      width: 20px;
      height: 20px;
    }

    .banner-text {
      font-family: var(--font-body);
      font-size: 0.875rem;
      color: #7F1D1D;
      flex: 1;
      min-width: 200px;
    }

    .retry-btn {
      color: #9E1B32;
      font-weight: 500;
      border: 1px solid #9E1B32;
      border-radius: 6px;
      padding: 6px 12px;
      transition: all 0.2s;
    }

    .retry-btn:hover {
      background: #9E1B32;
      color: white;
    }

    .retry-btn mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
      margin-right: 4px;
    }

    @media (max-width: 599px) {
      .offline-banner {
        padding: 8px 16px;
      }
      
      .banner-text {
        font-size: 0.8125rem;
        order: 3;
        width: 100%;
        margin-top: 8px;
      }
      
      .retry-btn {
        order: 2;
      }
    }
  `]
})
export class OfflineBannerComponent implements OnInit, OnDestroy {
  isOffline = false;

  /**
   * Stored as a single bound reference. Passing a fresh arrow function to
   * removeEventListener would never match the one that was added, leaking a
   * listener (and this component) on every destroy.
   */
  private readonly onConnectionChange = (): void => this.updateOnlineStatus();

  ngOnInit(): void {
    this.updateOnlineStatus();

    window.addEventListener('online', this.onConnectionChange);
    window.addEventListener('offline', this.onConnectionChange);
  }

  ngOnDestroy(): void {
    window.removeEventListener('online', this.onConnectionChange);
    window.removeEventListener('offline', this.onConnectionChange);
  }

  private updateOnlineStatus(): void {
    const wasOffline = this.isOffline;
    this.isOffline = !navigator.onLine;
    
    if (wasOffline && !this.isOffline) {
      // Came back online - could trigger data sync here
      console.info('[OfflineBanner] Connection restored');
    }
  }

  checkConnection(): void {
    if (navigator.onLine) {
      this.isOffline = false;
    }
    // Force a reload to sync data
    window.location.reload();
  }
}