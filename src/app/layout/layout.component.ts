import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { HeaderComponent } from './header/header.component';
import { ToastContainerComponent } from './toast/toast-container.component';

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
export class LayoutComponent {
  /** Derived so the copyright line does not go stale each January. */
  readonly currentYear = new Date().getFullYear();
}