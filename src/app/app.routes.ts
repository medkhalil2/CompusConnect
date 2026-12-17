import { Routes } from '@angular/router';
import { LayoutComponent } from './layout/layout.component';
import { authGuard, roleGuard, contentCreatorGuard, clubManagerGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';

export const routes: Routes = [
  {
    path: '',
    component: LayoutComponent,
    // Everything inside the app shell requires a signed-in user.
    canActivate: [authGuard],
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
      },
      {
        path: 'events',
        loadComponent: () => import('./features/events/events.component').then(m => m.EventsComponent),
      },
      {
        path: 'events/new',
        canActivate: [contentCreatorGuard],
        loadComponent: () => import('./features/events/event-form/event-form.component').then(m => m.EventFormComponent),
      },
      {
        path: 'events/:id',
        loadComponent: () => import('./features/events/event-detail/event-detail.component').then(m => m.EventDetailComponent),
      },
      {
        path: 'events/:id/edit',
        canActivate: [contentCreatorGuard],
        loadComponent: () => import('./features/events/event-form/event-form.component').then(m => m.EventFormComponent),
      },
      {
        path: 'clubs',
        loadComponent: () => import('./features/clubs/clubs.component').then(m => m.ClubsComponent),
      },
      {
        path: 'clubs/new',
        loadComponent: () => import('./features/clubs/club-form/club-form.component').then(m => m.ClubFormComponent),
      },
      {
        path: 'clubs/:id/edit',
        loadComponent: () => import('./features/clubs/club-form/club-form.component').then(m => m.ClubFormComponent),
        canActivate: [clubManagerGuard],
      },
      {
        path: 'clubs/:id',
        loadComponent: () => import('./features/clubs/club-detail/club-detail.component').then(m => m.ClubDetailComponent),
      },
      {
        path: 'announcements',
        loadComponent: () => import('./features/announcements/announcements.component').then(m => m.AnnouncementsComponent),
      },
      {
        path: 'announcements/new',
        loadComponent: () => import('./features/announcements/announcement-form/announcement-form.component').then(m => m.AnnouncementFormComponent),
        canActivate: [contentCreatorGuard],
      },
      {
        path: 'announcements/:id/edit',
        loadComponent: () => import('./features/announcements/announcement-form/announcement-form.component').then(m => m.AnnouncementFormComponent),
        canActivate: [contentCreatorGuard],
      },
      {
        path: 'announcements/:id',
        loadComponent: () => import('./features/announcements/announcement-detail/announcement-detail.component').then(m => m.AnnouncementDetailComponent),
      },
      {
        path: 'calendar',
        loadComponent: () => import('./features/calendar/calendar.component').then(m => m.CalendarComponent),
      },
      {
        path: 'notifications',
        loadComponent: () => import('./features/notifications/notifications.component').then(m => m.NotificationsComponent),
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/profile/profile.component').then(m => m.ProfileComponent),
      },
      {
        path: 'settings',
        loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent),
      },
      {
        path: 'admin',
        loadComponent: () => import('./features/admin/admin.component').then(m => m.AdminComponent),
        canActivate: [roleGuard('admin')],
      },
    ],
  },
  {
    path: 'auth/login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent),
  },
  {
    path: 'auth/register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register/register.component').then(m => m.RegisterComponent),
  },
  {
    path: 'error',
    loadComponent: () => import('./core/error-handler/error-page.component').then(m => m.ErrorPageComponent),
  },
  {
    path: '**',
    loadComponent: () => import('./features/not-found/not-found.component').then(m => m.NotFoundComponent),
  },
];