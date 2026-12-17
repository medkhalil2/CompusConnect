import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { HeaderComponent } from './header/header.component';
import { ToastContainerComponent } from './toast/toast-container.component';
import { NotificationService } from '../core/services/notification.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    HeaderComponent,
    ToastContainerComponent,
  ],
  template: `
  <div class="layout-wrapper">
    <app-header />
    
    <main id="main-content" class="main-content">
      <router-outlet />
    </main>

    <footer class="app-footer" role="contentinfo">
      <div class="footer-left">
        CampusConnect • Episup University Academic Operations
      </div>
      <div class="footer-right">
        © {{ currentYear }} Episup University. All rights reserved. Intellectual Authority &amp; System Integrity.
      </div>
    </footer>

    <app-toast-container />
  </div>
  `,
  styles: [`
  .layout-wrapper {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    background-color: var(--bg-page);
  }

  .main-content {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
  `]
})
export class LayoutComponent implements OnInit, OnDestroy {
  private readonly notifications = inject(NotificationService);

  /** The shell only renders for signed-in users, so this is the one place realtime is opened. */
  ngOnInit(): void {
    this.notifications.connectRealtime();
    // The header badge reads this count. Realtime re-reads it on connect; this covers a socket that never connects.
    // A failure leaves the badge at zero, which the next successful connect corrects.
    this.notifications.refreshUnreadCount().catch(() => undefined);
  }

  ngOnDestroy(): void {
    this.notifications.disconnectRealtime();
  }

  /** Derived so the copyright line does not go stale each January. */
  readonly currentYear = new Date().getFullYear();
}