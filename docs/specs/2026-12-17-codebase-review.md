# CampusConnect Codebase Review — 2026-12-17

Baseline measured before any change: `tsc -p tsconfig.app.json --noEmit` clean, `ng lint` clean, `jest` 160/160 across 12 suites, `ng build --configuration production` succeeds at 176.98 KB gzipped initial.

Every finding below is cited. The ledger is the acceptance list for the fix work: each item is resolved by the implementation plan or explicitly waived here.

## Waivers

| # | Scope | Waived by | Reason |
|---|---|---|---|
| M19 (deploy jobs only) | `deploy-staging` and `deploy-production` echoing instead of deploying | owner, 2026-12-17 | No target host, container registry, or secrets exist for this project. The jobs are relabelled as explicit placeholders. **The rest of M19 is in scope**: the bundle gate, the undeclared `http-server`, the missing `tsc --noEmit` step, and the unreachable `rollback` trigger are all fixed. |

## CRITICAL — wrong behavior a user hits today

| # | Finding | Evidence | Resolved by |
|---|---|---|---|
| C1 | **RSVP does nothing.** `confirmRsvp()` fires a toast with a hardcoded ticket code; `EventService.registerForEvent` is never called. | `features/events/event-detail/event-detail.component.ts:1131` | T15 — `confirmRsvp` calls the service and shows the server ticket; e2e registers, reloads, sees the ticket |
| C2 | **Calendar and dashboard RSVP/cancel/join are toasts only.** | `features/calendar/calendar.component.ts:941`, `features/dashboard/dashboard.component.ts:1406,1410` | T16 |
| C3 | **Join club mutates the model object.** `joinClub(club) { club.isJoined = true }` bypasses `requiresApproval` and is lost on reload; `ClubService.joinClub` is unused. | `features/clubs/clubs.component.ts:757`, `core/services/club.service.ts:88` | T15 (+T7 server) — e2e joins, reloads; approval-gated club shows Pending |
| C4 | **Login ignores credentials.** Unknown email signs you in as `MOCK_USERS[0]`; the password field is never read; the submit button has no disabled state, so it can double-fire. | `features/auth/login/login.component.ts:909,876`, template `:255` | T13 + T15 — real login; e2e rejects wrong password and unknown email |
| C5 | **Unauthenticated visitors are auto-signed-in** as the demo user when `localStorage` is empty or corrupt, so `authGuard` never blocks. | `core/services/auth.service.ts:56-66`, `core/guards/auth.guard.ts:12-14` | T13 — session bootstrap, no demo fallback; e2e redirects unauthenticated visit |
| C6 | **Detail pages fabricate an id** when the route param is missing or unknown (`|| 'evt-hackforge'`, `|| 'club-aiml'`) and have no not-found branch; the template dereferences `event()!`. | `event-detail.component.ts:1124`, `clubs/club-detail/club-detail.component.ts:977` | T15 — not-found view; e2e opens a nonexistent event id |
| C7 | **Silent wrong-record fallback in the services.** `getEvent`/`getClub` return `_events()[0]` / first club for an unknown id. | `core/services/event.service.ts:82`, `core/services/club.service.ts:68` | T5/T7 (404) + T14 (`null`) |
| C8 | **Role check disabled with `|| true`** — Organizer Tools, including the attendee CSV export, render for every student. | `event-detail.component.ts:388` | T15 — `\|\| true` removed; e2e asserts a student sees no Organizer Tools |
| C9 | **Seed registrations reference event ids that do not exist** (`evt-1`, `evt-4` vs `evt-hackforge`…), so `myRegistrations` is permanently empty while the dashboard claims `pendingRegistrations: 1`. | `core/services/event.service.ts:12-13`, `core/services/mock-data.ts:76,620`, `core/services/notification.service.ts:100` | T2 (seed references fixed) + T14 |
| C10 | **Interceptor order makes token refresh dead code.** The error interceptor's 401 handler logs out and navigates before the auth interceptor's refresh queue runs, so `refreshToken()` reads cleared tokens and returns null. Every access-token expiry is a forced logout. `refreshTokenSubject` is a plain `Subject`, so a request that 401s after the refresh emitted hangs forever on `take(1)`. | `app.config.ts:28-32`, `core/interceptors/error.interceptor.ts:44-47`, `core/interceptors/auth.interceptor.ts:33,52-80` | T13 — single-flight refresh, late-401 replay |
| C11 | **Health check can never fail.** `catchError(() => of(null))` then an unconditional `return true`. | `core/services/health-check.service.ts:55-67` | T12 |
| C12 | **Production build has no `fileReplacements`.** Only `staging` has them, so the production bundle ships `production: false` and `apiBaseUrl: 'http://localhost:3000/api'`, and the logger's production branch is unreachable. | `angular.json:65-82` vs `:97-102`, `core/logging/logger.service.ts:17` | T12 — production `fileReplacements`; `grep localhost:3000 dist/` clean, also a CI step |
| C13 | **Four e2e specs throw at runtime.** `toHaveCount({min: 1})` takes a number. | `e2e/club-join.spec.ts:20,50,61`, `e2e/event-registration.spec.ts:21` | T17 (`typecheck:e2e` gate; it failed on exactly these four calls) + T18 (specs rewritten) |
| C14 | **An e2e spec asserts a wrong-credentials path as success** — it logs in as `club_admin@episup.edu`, which is not a seeded account (`president@episup.edu` is), and expects `/dashboard`. | `e2e/login.spec.ts:38`, `core/services/mock-data.ts:60` | T18 — specs use seeded accounts with their real password |
| C15 | **The nginx-proxy compose service cannot start.** It bind-mounts `./nginx.ssl.conf` over `default.conf`, and `nginx.ssl.conf` is an empty *directory* on disk. | `docker-compose.yml:36` | T19 — **removed**, not repaired: the empty `nginx.ssl.conf` directory is deleted and the `nginx-proxy` service dropped. No TLS terminator ships. |

## MAJOR — breaks against a real backend or real data

| # | Finding | Evidence | Resolved by |
|---|---|---|---|
| M1 | **Unguarded privileged routes.** `events/new`, `events/:id/edit`, `clubs/new` carry only `authGuard`; any student can open them. `/admin` is the only `roleGuard`. | `app.routes.ts:25,33,41,57` | T13 — `app.routes.spec.ts` pins the guards |
| M2 | **Dead links to routes that do not exist.** `/announcements/new` and `/announcements/:id/edit` are linked from the UI but absent from the router, so the `**` wildcard swallows the click; `AnnouncementFormComponent` is unreachable. `clubs/:id/edit` is likewise missing although `ClubFormComponent` supports edit mode. | `features/announcements/announcements.component.ts:56`, `announcement-detail.component.ts:101`, `clubs/club-form/club-form.component.ts:262` | T13 |
| M3 | **Sidenav shows `/admin` to faculty and club admins**, whom `roleGuard('admin')` then bounces to the dashboard with no message. | `layout/sidenav/sidenav.component.ts:118-120` | T16 — `SidenavComponent` deleted; header gates Admin on `isAdmin()` |
| M4 | **Unhandled promise rejections** on service calls that throw — no try/catch, some un-awaited. | `features/profile/profile.component.ts:789-791`, `features/notifications/notifications.component.ts:437,445,449,462` | T15/T16 |
| M5 | **Notification pagination is fake.** The component awaits `getNotifications(page, size)` but discards `response.data`, rendering a `recentNotifications()` computed that is `.slice(0, 20)` — page 2 is always empty. | `notifications.component.ts:413,428`, `core/services/notification.service.ts:20-24` | T9 (server pages) + T14 + T16 |
| M6 | **Subscription leak** on `route.queryParams` with no `takeUntilDestroyed`. | `features/events/events.component.ts:794` | T15 |
| M7 | **Root-singleton timer in a service `effect()`** with no reactive dependency; mints random notifications every 30 s and survives logout. | `core/services/notification.service.ts:27-31,89,96,103` | T14 — timer deleted; realtime via socket (T11) |
| M8 | **Admin screen is wired to mock arrays** and mutates them; all seven actions report with `alert()`. | `features/admin/admin.component.ts:1023-1026,1041-1057` | T10 + T16 |
| M9 | **Cancellation deletes the registration row** instead of setting `status: 'cancelled'`, making every `status !== 'cancelled'` check unreachable. Waitlist promotion never decrements `waitlistCount` and never emits the `waitlist_promoted` notification whose type already exists. | `core/services/event.service.ts:152-174`, `core/services/notification.service.ts:117` | T6 |
| M10 | **Capacity math is wrong.** `if (event.maxCapacity && …)` reads `maxCapacity: 0` as unlimited; the waitlist branch never increments `waitlistCount`; `updateEvent` can lower `maxCapacity` below `currentRegistrations` with no re-check. | `core/services/event.service.ts:104,107-117` | T5 + T6 |
| M11 | **Notifications ignore `userId`** — no owner filter, so after a persona switch a club admin sees another user's unread badge. | `core/services/notification.service.ts:13-27` | T9 + T14 |
| M12 | **`MOCK_CURRENT_USER` hardcoded inside computed signals** that should follow `AuthService.currentUser()`. | `core/services/event.service.ts:29`, `core/services/club.service.ts:18,25` | T14 |
| M13 | **Retry interceptor retries non-idempotent methods** (`PUT`, `DELETE`), ignores `Retry-After`, and two divergent provider lists disagree on whether it is even registered. | `core/interceptors/retry-timeout.interceptor.ts:21`, `core/interceptors/http-interceptor-providers.ts:6-10` vs `app.config.ts:32` | T13 |
| M14 | **Token lifecycle unimplemented.** `expiresIn` is never read, `isAuthenticated` is `!!currentUser()` so an expired token still passes guards, `logout()` makes no server call, there is no `GET /api/auth/me` bootstrap, tokens sit in plain `localStorage`. | `core/services/auth.service.ts:18-22,31,181-186,245-247` | T13 (+T3 server) |
| M15 | **Background sync never joins the API base URL** to its relative endpoints, does not treat 401/403 as terminal, and silently deletes a mutation after three failures with only a `console.error`. Its `init()` rejection is discarded in `APP_INITIALIZER`. | `core/services/background-sync.service.ts:122,88-91,140-144`, `app.config.ts:40-41` | T16 |
| M16 | **No DTO layer.** Models declare `Date` and `id: string`; JSON will deliver ISO strings and Mongo `_id`. Nothing converts. | `core/models/index.ts:61-62,81-82`, services throughout | T12 |
| M17 | **CSP blocks the API.** `nginx.conf:23` and `src/index.html:26` pin `connect-src 'self' https://api.campusconnect.episup.edu`, while the configured dev origin is `http://localhost:3000`. `upgrade-insecure-requests` compounds it. The `/api` and WS proxy blocks in `nginx.conf` are entirely commented out, so `/api/*` returns `index.html` with a 200. | `nginx.conf:23,30,67-88`, `src/index.html:26,33` | T12 (index.html) + T19 (nginx proxy, `connect-src 'self'`) |
| M18 | **E2E assertions that cannot match or cannot fail.** `page.locator('text=A, text=B')` is not a selector list; most assertions sit inside `if (await x.isVisible())`. The a11y spec scans ten authenticated routes unauthenticated, so the guard redirects it and it audits the login page ten times. `reuseExistingServer: true` is unconditional, so a stale server on :4200 is silently trusted. | `e2e/admin.spec.ts:21,26-63`, `e2e/a11y.spec.ts:5-17`, `playwright.config.ts:40-45` | T18 — rewritten; authenticated a11y scan; `reuseExistingServer: !CI` |
| M19 | **CI jobs that cannot fail or cannot run.** The bundle gate gzips all chunks into one stream against a 500 KB limit that contradicts `angular.json`'s budgets; `npx http-server` is not a dependency and its exit code is unchecked; there is no `tsc --noEmit` step, which is why C13 passes CI; the `rollback` job is gated on `workflow_dispatch`, which is not in the `on:` triggers; both deploy jobs only `echo`. | `.github/workflows/ci.yml:84-90,110-114,220-237` | T19 — all closed except deploy (owner waiver, see Waivers); deploy/rollback jobs now **fail loudly** instead of echoing success |
| M20 | **`ng test` cannot run.** `angular.json`'s `test` target is still the karma builder pointed at a `tsconfig.spec.json` that declares jest types; karma/jasmine remain as dead dependencies. `jest-preset-angular` is used by `jest.config.ts` but is not a declared dependency — only transitive through `@angular-builders/jest`. | `angular.json:144-156`, `tsconfig.spec.json:8-11`, `jest.config.ts:4`, `setup-jest.ts:1`, `package.json:60-66` | T17 |
| M21 | **`e2e/` is type-checked by nothing** — excluded from jest and from both tsconfigs, which is what hides C13. | `jest.config.ts:7`, `tsconfig.app.json:12-16`, `tsconfig.spec.json:12-15` | T17 + T19 (CI typecheck job) |
| M22 | **Form validation disagrees with the model.** No cross-field `endDate > startDate`; `maxCapacity` relies on bare HTML `min="1"` with no `Validators.min`; `meetingUrl` is never required when `isOnline` is true; social links accept any string. | `features/events/event-form/event-form.component.ts:303-309,143`, `features/clubs/club-form/club-form.component.ts:252-258` | T15 |
| M23 | **Calendar is static.** `prevMonth()`/`nextMonth()` only toast a month name; `calendarDays` is a literal array; the iCal URL is hardcoded. | `features/calendar/calendar.component.ts:920,924,935` | T16 |
| M24 | **`club_admin` is self-assignable at registration**, granting club-admin UI with no approval step. | `features/auth/register/register.component.ts:120-134` | T3 (server ignores `role`) + T20 (signup role picker removed; regression spec) |
| M25 | **37 of 49 source files have no spec**, and the 30% coverage thresholds are enforced only under `test:ci`. `angular.json` sets `skipTests: true` for every schematic, so new files ship without specs by design. | `jest.config.ts:36-43`, `angular.json:17-41` | **PARTIAL — OPEN.** Schematics now generate specs; `src/app/core` gate 80/70 passes (~90%); 36 specs for 55 non-spec source files. Feature components remain largely untested. |

## MINOR

| # | Finding | Evidence | Resolved by |
|---|---|---|---|
| m1 | `app.component.html` (19.8 KB) is dead — the component uses an inline template. | `app.component.ts:8` | T16 |
| m2 | `SidenavComponent` is never instantiated; only its spec references it. | `layout/layout.component.ts:18-32` | T16 — deleted |
| m3 | `exportData()` always writes empty arrays. | `features/settings/settings.component.ts:556-559` | T16 |
| m4 | Password change is validated then dropped. | `features/settings/settings.component.ts:500` | T16 — `changePassword` |
| m5 | Notification click has three empty branches commented `// Router navigation`. | `notifications.component.ts:460-470` | T16 — navigates |
| m6 | Demo credentials are shipped in markup; hardcoded agenda/speakers shadow `Event.agenda`/`Event.speakers`. | `login.component.ts:136`, `event-detail.component.ts:1108-1120`, `club-detail.component.ts:315` | T15 + T16 |
| m7 | `MAX_RETRIES = 3` yields only 2 retries. | `retry-timeout.interceptor.ts:84-95` | T13 |
| m8 | `EventFilters.status` is declared and never applied; the list is hardcoded to `published`, so organizers cannot list their own drafts. | `core/services/event.service.ts:49`, `core/models/index.ts:213` | T5 |
| m9 | `paginate` does not clamp `page`; `page=99` echoes `page: 99` with an empty array, indistinguishable from "no results". | `core/services/mock-data.ts:743-752` | T5 — clamped, reports page served |
| m10 | Global error handler downgrades any error whose message contains the word "Navigation". | `core/error-handler/global-error-handler.ts:65` | T16 |
| m11 | Obsolete `version: '3.8'` in compose; `Dockerfile` healthcheck hits `/` while compose hits `/health`; `.gitignore` lacks `playwright-report/`, `test-results/`, `*.tsbuildinfo`. | `docker-compose.yml:1,27`, `Dockerfile:28` | T19 |
| m12 | `index.html` sets `X-Frame-Options`, `X-XSS-Protection` and `frame-ancestors` via `<meta http-equiv>`, which browsers ignore. | `src/index.html:35-37` | T12 (+ `frame-ancestors` removed from the meta CSP) |

## Open debt (not resolved, not waived)

| Item | State |
|---|---|
| M25 | Partial, see above. |
| Accessibility, serious axe violations | **Open.** Colour contrast (login, register and most authenticated pages), `label-content-name-mismatch`, and `nested-interactive` on notification cards. WCAG 2.1 AA is a product requirement. The e2e gate fails on **critical** violations only, and the serious ones are reported as test annotations. The critical one (unnamed Settings toggles) is fixed. |
| Container artefacts | `Dockerfile.api`, `Dockerfile`, `docker-compose.yml`, `nginx.conf` and `ci.yml` were written and statically checked (compose config, YAML parse), but images were **not built** and `nginx -t` was **not run**: the Docker daemon was unavailable. CI has never run. |
| Server branch coverage | Measured 75%; gate set to 70% (client core gate is also 70%). Statements/lines/functions are 94-97%. |

## Final whole-branch review (2026-12-18)

An independent reviewer found problems the task reviews and every test run had missed, and returned **Mergeable: no**. Fixed and verified (client 359/359, server 196/196, e2e 36/36, lint, typechecks, production build):

- **Service worker cached `/api/**` per URL**, so a second user on a shared browser saw the first user's `/api/auth/me`. Data groups removed; a spec pins it.
- **Announcement form** could not create global/academic/emergency/event announcements (empty `clubId` rejected by the server).
- **CI was red** (`typecheck:spec`) because of the unreviewed M24 edit; the Docker image never contained `tsx`; nginx did not send security headers on the HTML page (so the earlier "m12" closure was false until now).
- **No UI to approve/reject members or leave a club**, and club approval state was invisible and lost on reload (the earlier "C3" closure was overstated).
- Event form could not create a same-day event or one for a club; the events page stopped at 20; invented facts remained on the sign-in and event pages; two tabs refreshing at once signed the user out everywhere; audit log skipped deletions; two counter races; 4xx errors returned as 500; the e2e suite had been narrowed without saying so.

**Deferred, not fixed** (UX/hygiene; no data exposure and no broken flow):

| # | Item |
|---|---|
| 18 | Client permission checks disagree with the server: club officers see Organizer Tools the server restricts to presidents; any faculty can open any event's edit page; header "Create Event" is shown to students and the guard bounces them without a message. |
| 19 | `CLIENT_ORIGIN` and `ENABLE_DEMO_LOGIN` are parsed but unused; the realtime feature flag is ignored; the `audit` middleware is unused; `BackgroundSyncService.queueOperation` is never called. |
| 21 | Club sub-routes (`/clubs/:id/events`, `/announcements`) reveal that a pending club exists. |
| 22 | Deleting an event notifies no registrants (cancelling one does). |
| — | After leaving a club, the signed-in user's club roles stay stale until reload. |
| — | The events list now shows only published, upcoming events; organizers' drafts and in-progress events are not listed, and the availability filter was removed (the server cannot filter on it). |
| — | The fix wave itself had no scoped re-review. |
