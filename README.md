# Campus Connect

Campus life hub for EPISUP students, clubs and staff, built with Angular 18 and Angular Material.
Browse and register for events, join clubs, read announcements, and manage a profile, all with role-based access.

> **Prototype:** there is no backend. All data comes from in-memory mock data (`src/app/core/services/mock-data.ts`)
> and API calls are simulated. Profile and settings changes persist in `localStorage` only.
> Passwords are not checked or stored.

## Features

- Dashboard, events (create, edit, register, waitlist), clubs (join, members, roles), calendar
- Announcements and notifications
- Profile and settings (appearance, notifications, privacy, account)
- Admin area
- Role-based guards: student, club admin, faculty, admin
- Installable PWA with offline page
- Custom design system on top of Angular Material (see `DESIGN.md` / `PRODUCT.md` if included)

## Demo accounts

The app signs in as a demo student on first load. Use the login page to switch persona.
Password for all demo accounts: `demo123`

| Role       | Email                  |
| ---------- | ---------------------- |
| Student    | student@episup.edu     |
| Club admin | president@episup.edu   |
| Faculty    | faculty@episup.edu     |
| Admin      | admin@episup.edu       |

## Getting started

Requires Node 20+.

```bash
npm ci
npm start          # http://localhost:4200
```

## Scripts

| Command                 | Purpose                          |
| ----------------------- | -------------------------------- |
| `npm start`             | Dev server                       |
| `npm run build:prod`    | Production build                 |
| `npm test`              | Unit tests (Jest)                |
| `npm run test:ci`       | Unit tests with coverage         |
| `npm run e2e`           | Playwright end-to-end tests      |
| `npm run lint`          | ESLint                           |

For e2e tests, install browsers once with `npx playwright install`.

## Docker

```bash
docker compose up frontend-dev    # dev server with hot reload on :4200
docker compose up frontend-prod   # nginx production image
```

## Project layout

```
src/app/
  core/       models, services (auth, events, clubs, ...), guards, interceptors
  features/   admin, announcements, auth, calendar, clubs, dashboard, events,
              notifications, profile, settings
  layout/     shell, header, navigation
  shared/     reusable components
e2e/          Playwright specs
```

## License

Add a license before publishing (e.g. MIT).
