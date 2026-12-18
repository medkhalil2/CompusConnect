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
      background: var(--bg-card);
      color: var(--ink);
      border-radius: 12px;
      padding: 14px 16px;
      border: 1px solid var(--line);
      animation: slideInUp 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes slideInUp {
      from { opacity: 0; transform: translateY(20px); }
      to { opacity: 1; transform: translateY(0); }
    }

    @media (prefers-reduced-motion: reduce) {
      .toast-item { animation: none; }
    }

    .toast-icon {
      flex-shrink: 0;
      width: 24px;
      height: 24px;
      display: flex;
      align-items: center;
      justify-content: center;

      mat-icon {
        font-size: 22px;
        width: 22px;
        height: 22px;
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
      font-size: 0.9375rem;
      font-weight: 600;
      color: var(--ink);
      line-height: 1.3;
      font-family: var(--font-body);
    }

    .toast-desc {
      font-size: 0.875rem;
      color: var(--mute);
      line-height: 1.4;
      font-family: var(--font-body);
    }

    .toast-close {
      background: transparent;
      border: none;
      color: var(--mute);
      cursor: pointer;
      width: 32px;
      height: 32px;
      margin: -6px -8px -6px 0;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 6px;
      transition: color 0.15s ease;

      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }

      &:hover { color: var(--ink); }
      &:focus-visible { outline: 2px solid var(--hot); }
    }

    /* Severity */
    .toast-success { border-left: 4px solid var(--success); .toast-icon { color: var(--success); } }
    .toast-error { border-left: 4px solid var(--error); .toast-icon { color: var(--error); } }
    .toast-info { border-left: 4px solid var(--info); .toast-icon { color: var(--info); } }
    .toast-warning { border-left: 4px solid var(--warning); .toast-icon { color: var(--warning); } }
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
