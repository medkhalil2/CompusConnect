import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="not-found" aria-labelledby="nf-title">
      <p class="code">404</p>
      <h1 id="nf-title">Page not found</h1>
      <p>The page you are looking for does not exist or has moved.</p>
      <a routerLink="/dashboard">Back to dashboard</a>
    </main>
  `,
  styles: [`
    .not-found {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 24px;
      text-align: center;
    }
    .code { font-size: 4rem; font-weight: 700; margin: 0; }
    h1 { margin: 0; }
    a { text-decoration: underline; }
  `],
})
export class NotFoundComponent {}
