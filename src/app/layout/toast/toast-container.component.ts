import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { ToastService, Toast } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <div class="toast-wrapper" aria-live="polite">
      @for (toast of toastService.toasts(); track toast.id) {
        <!-- Dismissal is the close button's job; a click handler on the whole
             toast would be a mouse-only control duplicating it. -->
        <div
          class="toast-item"
          [ngClass]="'toast-' + toast.type"
          [attr.role]="toast.type === 'error' || toast.type === 'warning' ? 'alert' : 'status'"
        >
          <div class="toast-icon">
            <mat-icon>{{ getIcon(toast.type) }}</mat-icon>
          </div>
          <div class="toast-body">
            <strong class="toast-title">{{ toast.title }}</strong>
            @if (toast.message) {
              <span class="toast-desc">{{ toast.message }}</span>
            }
          </div>
          <button class="toast-close" (click)="dismiss(toast.id)" aria-label="Dismiss alert">
            <mat-icon>close</mat-icon>
          </button>
        </div>
      }
    </div>
  `,
  styles: [`
    .toast-wrapper {
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 99999;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-width: 420px;
      width: calc(100vw - 32px);
      pointer-events: none;
    }

    .toast-item {
      pointer-events: auto;
      display: flex;
      align-items: flex-start;
      gap: 12px;
      background: #ffffff;
      border-radius: 12px;
      padding: 14px 16px;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.16), 0 1px 3px rgba(15, 23, 42, 0.08);
      border: 1px solid #e2e8f0;
      cursor: pointer;
      animation: slideInUp 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      transition: transform 0.15s ease, opacity 0.15s ease;

      &:hover {
        transform: translateY(-2px);
        box-shadow: 0 14px 35px rgba(15, 23, 42, 0.22);
      }
    }

    @keyframes slideInUp {
      from {
        opacity: 0;
        transform: translateY(20px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .toast-icon {
      flex-shrink: 0;
      width: 32px;
      height: 32px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;

      mat-icon {
        font-size: 20px;
        width: 20px;
        height: 20px;
      }
    }

    .toast-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }

    .toast-title {
      font-size: 0.875rem;
      font-weight: 600;
      color: #0f172a;
      line-height: 1.3;
      font-family: var(--font-headline, 'Plus Jakarta Sans', sans-serif);
    }

    .toast-desc {
      font-size: 0.8125rem;
      color: #475569;
      line-height: 1.35;
      font-family: var(--font-body, 'Inter', sans-serif);
    }

    .toast-close {
      background: transparent;
      border: none;
      color: #94a3b8;
      cursor: pointer;
      padding: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 4px;
      transition: color 0.15s ease;

      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }

      &:hover {
        color: #0f172a;
      }
    }

    /* Type styles */
    .toast-success {
      border-left: 4px solid #10b981;
      .toast-icon {
        background: #ecfdf5;
        color: #059669;
      }
    }

    .toast-error {
      border-left: 4px solid #9e1b32;
      .toast-icon {
        background: #fdf2f4;
        color: #9e1b32;
      }
    }

    .toast-info {
      border-left: 4px solid #1e3a8a;
      .toast-icon {
        background: #eff6ff;
        color: #1e3a8a;
      }
    }

    .toast-warning {
      border-left: 4px solid #f59e0b;
      .toast-icon {
        background: #fffbeb;
        color: #d97706;
      }
    }
  `]
})
export class ToastContainerComponent {
  toastService = inject(ToastService);

  getIcon(type: Toast['type']): string {
    switch (type) {
      case 'success': return 'check_circle';
      case 'error': return 'error';
      case 'warning': return 'warning';
      case 'info':
      default: return 'info';
    }
  }

  dismiss(id: string): void {
    this.toastService.dismiss(id);
  }
}
