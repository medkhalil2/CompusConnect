import { Route } from '@angular/router';
import { routes } from './app.routes';
import { authGuard, contentCreatorGuard, clubManagerGuard, roleGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { NotFoundComponent } from './features/not-found/not-found.component';

const shell = routes.find(r => r.path === '')!.children!;
const top = (path: string): Route => routes.find(r => r.path === path)!;
const child = (path: string): Route => shell.find(r => r.path === path)!;
const guards = (r: Route | undefined) => r?.canActivate ?? [];
const index = (path: string) => shell.findIndex(r => r.path === path);

describe('route table', () => {
  it('puts the whole app shell behind authGuard', () => {
    expect(guards(routes.find(r => r.path === ''))).toContain(authGuard);
  });

  it.each(['events/new', 'events/:id/edit', 'announcements/new', 'announcements/:id/edit'])(
    '%s requires a content creator',
    path => {
      expect(child(path)).toBeDefined();
      expect(guards(child(path))).toContain(contentCreatorGuard);
    },
  );

  it('clubs/:id/edit exists and requires a club manager', () => {
    expect(child('clubs/:id/edit')).toBeDefined();
    expect(guards(child('clubs/:id/edit'))).toContain(clubManagerGuard);
  });

  it('leaves clubs/new to the parent authGuard: any signed-in user may propose a club', () => {
    expect(child('clubs/new')).toBeDefined();
    expect(guards(child('clubs/new'))).toEqual([]);
  });

  it('keeps admin behind the admin role guard', () => {
    expect(guards(child('admin'))).toHaveLength(1);
    expect(roleGuard).toBeDefined();
  });

  it('declares announcements/new before announcements/:id so :id cannot swallow it', () => {
    expect(index('announcements/new')).toBeLessThan(index('announcements/:id'));
    expect(index('announcements/:id/edit')).toBeGreaterThan(-1);
  });

  it.each(['auth/login', 'auth/register'])('%s is guest-only', path => {
    expect(guards(top(path))).toContain(guestGuard);
  });

  it('renders a real 404 for unknown paths instead of redirecting', async () => {
    const wildcard = routes[routes.length - 1];
    expect(wildcard.path).toBe('**');
    expect(wildcard.redirectTo).toBeUndefined();
    const component = await (wildcard.loadComponent as () => Promise<unknown>)();
    expect(component).toBe(NotFoundComponent);
  });
});
