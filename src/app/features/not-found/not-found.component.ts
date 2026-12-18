import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="not-found" aria-labelledby="nf-title">
      <p class="code" aria-hidden="true">404</p>
      <h1 id="nf-title">Page not <em class="hot">found</em></h1>
      <p class="msg">The page you are looking for does not exist or has moved.</p>
      <a routerLink="/dashboard" class="btn-link">Back to dashboard</a>
    </main>
  `,
  styles: [`
    :host { display: block; background: var(--bg-page); color: var(--ink); }
    .not-found {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      gap: 12px;
      padding: 24px;
      max-width: 960px;
      margin: 0 auto;
    }
    .code {
      font-family: var(--font-display);
      font-weight: 800;
      line-height: .8;
      font-size: clamp(120px, 28vw, 280px);
      margin: 0;
      color: var(--burgundy);
      -webkit-text-stroke: 2px var(--hot);
    }
    h1 {
      font-family: var(--font-display);
      font-weight: 800;
      text-transform: uppercase;
      line-height: .86;
      font-size: clamp(48px, 8vw, 88px);
      margin: 0;
    }
    .hot { color: var(--hot); font-style: normal; }
    .msg { margin: 0 0 8px; font-size: 1rem; color: var(--mute); }
    .btn-link {
      display: inline-flex;
      align-items: center;
      min-height: 40px;
      padding: 0 18px;
      border: 1.5px solid var(--hot);
      border-radius: 8px;
      color: var(--ink);
      text-decoration: none;
      font-weight: 600;
      transition: background-color .15s ease;
    }
    .btn-link:hover { background: rgba(255, 74, 99, .12); }
    .btn-link:focus-visible { outline: 2px solid var(--hot); outline-offset: 2px; }
  `],
})
export class NotFoundComponent {}
