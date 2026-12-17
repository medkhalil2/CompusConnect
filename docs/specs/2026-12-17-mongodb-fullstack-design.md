# CampusConnect: Real Backend on MongoDB — Design

**Date:** 2026-12-17
**Status:** Awaiting approval
**Defect ledger:** `2026-12-17-codebase-review.md` (same directory)
**Product brief:** `PRODUCT.md` and `DESIGN.md` sit in the parent directory of this repository, outside version control. Their binding statements are quoted where they constrain a decision below; nothing else in them contradicts this design.

## Intent and Why

CampusConnect looks finished and is not. The Angular 18 app builds clean, lints clean, and passes 160 unit tests, but its data layer is entirely in-memory mock state and several of its most visible actions never call a service at all: RSVP fires a toast, joining a club assigns `club.isJoined = true` on a local object, login ignores the password, the calendar's month arrows only announce a month they do not navigate to, and the admin screen mutates `MOCK_*` arrays and reports with `alert()`. Nothing a user does survives a reload.

This project makes the product real: a MongoDB-backed Express API becomes the single source of truth, every Angular service talks to it over HTTP, every interaction performs the thing it claims to perform, and the defects found in the review are fixed rather than carried across.

The why: the prototype has reached the end of what mock data can prove. Until a registration is a row in a database with a capacity check behind it, the waitlist, the approval workflow, the role model, and the notification feed are assertions, not behavior.

## Goals

1. **MongoDB is the source of truth.** Users, events, registrations, clubs, memberships, announcements, notifications, and refresh tokens are persisted collections. `mock-data.ts` survives only as a seed script and is deleted from the application bundle.
2. **Real authentication.** Password verification against a hash, access/refresh token pair, httpOnly refresh cookie, rotation with reuse detection, server-side role enforcement on every privileged route.
3. **Every interaction is real.** No handler in the UI may report success without a server call that succeeded. RSVP, cancel, join club, leave club, approve/reject member, all CRUD, calendar navigation, admin actions, data export, password change.
4. **The reviewed defects are fixed**, not ported. All CRITICAL and MAJOR findings in `docs/specs/2026-12-17-codebase-review.md` are resolved or explicitly waived there.
5. **Tested at three levels.** Server integration tests against a real MongoDB covering every endpoint and every invariant; client unit tests against `HttpTestingController`; Playwright end-to-end tests driving the real stack with a seeded database.

## Non-Goals

- No visual redesign. The existing SCSS, Angular Material theming, and component markup stay as they are except where a fix requires a change (adding a disabled state, an error branch, a not-found view).
- No state-management library. Signals stay.
- No file-upload backend. `AnnouncementAttachment` and avatar/cover URLs remain URL references; no binary storage.
- No email or push delivery. Notifications are in-app only.
- No multi-tenancy, no university SSO.
- **No real deployment pipeline** *(owner-waived, ledger item M19)*. No target host, registry, or secrets exist for this project. The unreachable `rollback` trigger is fixed and both deploy jobs are relabelled as explicit placeholders; everything else in CI is made to actually run and actually fail.
- No 2FA, and no document/charter review. The admin buttons promising them are deleted (see Admin scope).
- No iCal subscription feed. An external calendar client sends no cookie, so a real feed needs a second, capability-token authentication mechanism against a design committed to same-origin cookie auth. The fake `webcal://` button is removed.

## Anti-Goals

These would make the project a failure even if it technically worked:

- **Any mock fallback left in the running application.** A service that falls back to seed data when the API is unreachable reintroduces the exact dual-source-of-truth bug this project exists to remove.
- **Any UI action that reports success without a server round trip.**
- **A silent wrong-record fallback.** `getEvent()` currently returns `_events()[0]` for an unknown id. A missing record must produce a not-found state the user sees.
- **Client-supplied identity.** `registerForEvent(eventId, userId)` takes the acting user as an argument. The server must take the acting user from the token and from nowhere else.
- **Tests that pass without asserting.** The existing e2e suite wraps assertions in `if (await x.isVisible())`; four specs throw at runtime and are reported as passes.

## Constraints

| Constraint | Value | Consequence |
|---|---|---|
| MongoDB | 9.0.2, standalone at `127.0.0.1:27017`, installed as a demand-start Windows service the agent cannot start (access denied) | **No replica set, therefore no multi-document transactions.** Every invariant must hold under single-document atomic operations and unique indexes. Dev runs `mongod --dbpath .mongo-data` directly. |
| Node / npm | v26.12.1 / 12.2.1 | Server targets Node 22+ syntax; no native-addon dependencies (`bcryptjs`, not `bcrypt`). |
| Angular | 18.2, standalone components, signals, strict mode, `strictTemplates` | Existing patterns followed; no module-based code. |
| Auth transport | httpOnly refresh cookie (chosen by owner, matches `PRODUCT.md`) | Browser and API **must be same-origin**. Requires an `ng serve` proxy in dev and an nginx `/api` proxy in prod. CSP `connect-src 'self'` then stays correct. |
| Dev OS | Windows 11 | No shell-specific scripts; `cross-env` for env vars in npm scripts. |
| Existing CI | GitHub Actions, 9 jobs | Extended, not replaced. |

## Approaches Considered

### A. Adapter swap — keep service shapes, replace internals with HTTP *(chosen)*

Each Angular service keeps its public surface (`getEvents(filters)`, `registerForEvent(...)`) and its signal-based cache, but its body becomes an HTTP call plus a DTO→model mapping. Feature components change only where they were lying (calling nothing, mutating objects, swallowing errors).

**Trades off:** some service signatures are wrong for a real backend and must change anyway (`userId` arguments, the `*Sync` member accessors that cannot exist over HTTP), so "keep the shape" is not free. In exchange, the 160 existing unit tests mostly survive as HTTP-level tests, and the diff stays reviewable.

### B. Rewrite the data layer around a generic resource store

One `ApiResource<T>` abstraction with caching, then thin services over it.

**Rejected:** it is a second convention layered on a codebase that already has one, and the per-domain logic (waitlist promotion, membership approval, notification fan-out) does not generalize. Larger diff, no behavior gained.

### C. Keep mock data as an offline fallback

Services try HTTP, fall back to seed data when offline, PWA keeps working.

**Rejected on the owner's instruction and on merit:** it is the anti-goal above. The existing bugs — registrations seeded against event ids that do not exist, `MOCK_CURRENT_USER` hardcoded inside computed signals that should follow the logged-in user — are all consequences of two sources of truth. The existing `BackgroundSyncService` already provides the honest version of offline support: queue the mutation, replay it, show the user it is pending.

## Architecture

```
campus-connect-client/            (git repo root — now holds both apps)
├── shared/api-contract.ts        wire types, shared by both sides, types-only
├── src/                          Angular 18 app (existing)
│   └── app/core/api/             new: ApiClient + DTO mappers
├── server/                       new: Express 5 + Mongoose 8 (TypeScript, run via tsx)
│   ├── src/
│   │   ├── index.ts              composition root
│   │   ├── app.ts                express app factory (testable, no listen)
│   │   ├── config/env.ts         validated environment
│   │   ├── db/connect.ts         mongoose connection + index sync
│   │   ├── models/               mongoose schemas
│   │   ├── middleware/           auth, roles, validation, error, rate-limit
│   │   ├── modules/<domain>/     route + controller + service per domain
│   │   └── seed/seed.ts          idempotent seed from the old mock fixtures
│   └── tests/                    supertest integration tests
└── e2e/                          Playwright, now against the real stack
```

**Why `server/` inside the client repo (my call):** the repository is `campus-connect-client` and its history, CI, Dockerfiles, and tooling all live at its root. Restructuring into a monorepo with `client/` and `server/` siblings would rewrite every path in `angular.json`, the CI workflow, and both Dockerfiles for no behavioral gain. A `server/` subdirectory with its own `package.json` keeps one history, one CI run, and one `docker compose up`. The repository name becomes inaccurate; the README states what it now contains.

**Why no build step on the server (my call):** the server runs under `tsx` in development, test, and production. `tsc --noEmit` is the typecheck gate. This removes the `rootDir` conflict that sharing `shared/api-contract.ts` across two TypeScript projects would otherwise cause, and removes a build artifact from the Docker image.

### Request path

```mermaid
flowchart LR
  B[Browser] -->|same-origin /api| P[ng serve proxy / nginx]
  P --> E[Express]
  E --> M1[auth: verify access JWT]
  M1 --> M2[requireRole / ownership]
  M2 --> C[controller: zod validation]
  C --> S[domain service]
  S --> DB[(MongoDB)]
  S --> N[notification fan-out]
```

### Data model

Eight collections. `_id` is a Mongo `ObjectId`; every document is serialized with a `toJSON` transform that emits `id: string` and drops `_id`/`__v`, so the wire contract never leaks `_id` — the audit flagged this as a guaranteed break otherwise.

| Collection | Key fields | Indexes |
|---|---|---|
| `users` | `email` (lowercased), `passwordHash`, `firstName`, `lastName`, `role`, `avatarUrl` | unique `email` |
| `events` | denormalized `organizerName`, `clubName`; `currentRegistrations`, `waitlistCount`, `maxCapacity`, `waitlistEnabled`, `status` | `{status, startDate}`, `{clubId}`, `{organizerId}`, text index on `title`+`description`+`tags` |
| `registrations` | `eventId`, `userId`, `status: confirmed\|waitlisted\|cancelled`, `waitlistPosition`, `registeredAt`, `checkedInAt`, `ticketCode` | **unique `{eventId, userId}`**, `{eventId, status, waitlistPosition}` |
| `clubs` | denormalized `presidentName`, `memberCount`, `isPublic`, `requiresApproval`, `approvalStatus` | unique `name`, `{category}`, text index |
| `memberships` | `clubId`, `userId`, `role: member\|officer\|president`, `status: pending\|active\|rejected` | **unique `{clubId, userId}`**, `{clubId, status}` |
| `announcements` | `type`, `priority`, `isPinned`, `publishAt`, `expireAt`, `clubId`, `eventId` | `{isPinned, publishAt}`, `{clubId}`, TTL-free `expireAt` filter at query time |
| `notifications` | `userId`, `type`, `isRead`, `data` | `{userId, createdAt}`, `{userId, isRead}` |
| `refreshtokens` | `userId`, `tokenHash`, `family`, `expiresAt`, `revokedAt` | `{tokenHash}` unique, `{family}`, TTL on `expiresAt` |
| `auditlogs` | `actorId`, `actorName`, `action`, `targetType`, `targetId`, `summary`, `category: security\|governance\|broadcast\|iam`, `createdAt` | `{createdAt}`, `{category, createdAt}` |

**Denormalized names** (`organizerName`, `clubName`, `presidentName`, `authorName`) are kept because the existing UI reads them directly and the current models declare them. They are written on create and refreshed when the referenced document's name changes; a user renaming themselves is rare enough that a scan-and-update on that path is acceptable.

**Rich presentation content** — `Event.agenda`, `speakers`, `perks`, `prerequisites`; `Club.researchFocusAreas`, `publications`, `executiveBoard`, `photos`, `socialLinks` — are declared in the existing models and currently hardcoded in the detail components. They become real sub-documents, written by the seed and served by the API *(my call)*. The create/edit forms do not expose editors for them in this pass; they are seeded content a later form can edit. Leaving them hardcoded would contradict Goal 3 and would read, correctly, as an unfinished job.

**Viewer-specific fields** — `Club.isJoined`, `Event.ticketCode`, `Event.statusLabel`, `Event.waitlistCount` — are computed per authenticated requester and embedded in the response *(my call)*. The alternative, a client-side join against `/me/memberships` and `/me/registrations`, keeps responses cacheable but adds a second fetch to every list page and two caches to invalidate on every RSVP. At this scale the embedded form is simpler and keeps the existing components unchanged. Responses carrying them are `Cache-Control: private, no-store`.

### Concurrency without transactions

The two invariants that matter are *a user registers for an event at most once* and *confirmed registrations never exceed capacity*. With no replica set, both are enforced without transactions:

- **At-most-once** is the unique index on `{eventId, userId}`. A duplicate `POST /register` raises a Mongo duplicate-key error (code 11000), which the service maps to `409 Conflict` rather than creating a second row. A cancelled registration is re-activated in place, never re-inserted — which also fixes the current code deleting the row and making every `status !== 'cancelled'` check unreachable.
- **Capacity** is a conditional atomic increment on the event document:
  `findOneAndUpdate({_id, $expr: {$lt: ['$currentRegistrations', '$maxCapacity']}}, {$inc: {currentRegistrations: 1}}, {new: true})`.
  A null result means full; the caller then takes the waitlist branch (`$inc: {waitlistCount: 1}`) or returns `409`. The counter and the registration row are two writes that cannot be atomic together; the ordering is *claim the seat first, then write the row*, and if the row insert fails the seat is released by a compensating `$inc: -1`. Capacity can therefore be briefly under-reported, never over-subscribed. An unlimited event is `maxCapacity: null`, never `0` — the current `if (event.maxCapacity && ...)` reads `0` as unlimited.
- **Waitlist promotion** on cancellation pops the lowest `waitlistPosition` with a single `findOneAndUpdate`, so two concurrent cancellations cannot promote the same person twice.

### Club lifecycle and role grants

*(My call, with the owner's answer to the role question.)*

- A club created by a non-admin is inserted with `approvalStatus: 'pending'` and is visible only to its creator and to admins. `GET /api/clubs` filters to `approved` for everyone else. A club created by an admin is `approved` immediately.
- Approving a club sets `approvalStatus: 'approved'` and creates a `president` membership for the creator in the same operation. Rejecting sets `'rejected'` with a reason, notifies the creator, and is not terminal — the creator may edit and resubmit, which returns the club to `pending`.
- **`club_admin` is derived, never stored.** `users.role` holds the platform role only: `student`, `faculty`, or `admin`. Whether a user may manage a given club is answered by looking up their `memberships` row for that club (`president` or `officer`). `GET /api/auth/me` returns a `clubRoles: Record<clubId, role>` map alongside the user so the UI can keep rendering role-aware chrome. This removes the stale-token problem entirely: a newly approved president does not have to wait out a 15-minute access token before they can act.
- The existing `UserRole` union keeps `club_admin` for template compatibility; `AuthService.isClubAdmin()` becomes `clubRoles` being non-empty rather than a stored role.
- **Self-registration creates `student` accounts only.** `faculty` and `admin` come from the seed or from an admin's grant. The role selector leaves the signup form. Self-asserted `faculty` is the same privilege-escalation hole as self-asserted `club_admin` (ledger M24) with a different label, and faculty can publish campus-wide and emergency announcements.

### Authorization matrix

Enforced server-side; the client guards mirror it for navigation only.

| Action | Permitted to |
|---|---|
| Create event | club `president`/`officer` (for their club), `faculty`, `admin` |
| Edit / delete event | its organizer, a `president` of its club, `admin` |
| Create club | any authenticated user (lands in `pending`) |
| Edit / delete club | its `president`, `admin` |
| Approve / reject club | `admin` |
| Approve / reject member | club `president`/`officer`, `admin` |
| Create announcement, type `club` | `president`/`officer` of that club, `admin` |
| Create announcement, type `global`, `academic`, `emergency` | `faculty`, `admin` |
| Create announcement, type `event` | the event's organizer, `admin` |
| Edit / delete announcement | its author, `admin` |
| Any `/api/admin/*` route | `admin` |

### Admin scope

The admin screen keeps only what real data supports *(owner's answer: "make real what the data supports; delete the rest")*.

**Becomes real:**
- KPI tiles — counts from aggregation over `users`, `events`, `clubs`, `announcements`, replacing the four literals.
- Club approval queue — `GET /api/admin/clubs/pending`, approve and reject.
- Campus-wide announcement — creates a `global` or `emergency` announcement and fans out in-app notifications. The button's label drops "SMS, Push & Email"; delivery is in-app only.
- CSV export of users and of events — a server endpoint streaming `text/csv`.
- Platform audit log — backed by the `auditlogs` collection, written on every privileged mutation (club approval/rejection, role grant, role revocation, user deletion, campus-wide announcement, event/club deletion by an admin). *(Amended during execution: the entries are written by the service through `recordAudit`, not by a response-`finish` middleware. A middleware cannot see the id of a document the handler just created, which is exactly what a governance entry must name. The actor lookup is a single shared helper.)*

**Deleted from the UI:** the 2FA verification action and the charter/PDF review action. Both promise subsystems this project does not build, and the ledger's rule is that a handler may not report a success that did not happen.

### Notifications

Fan-out is explicit; nothing is random.

| Trigger | Recipients | Type |
|---|---|---|
| Registration confirmed / waitlisted | the registrant | `event_registration` |
| Waitlist promotion | the promoted user | `waitlist_promoted` |
| Event updated (date, time, location, or cancellation only) | confirmed + waitlisted registrants | `event_updated`, `event_cancelled` |
| Announcement published, type `club` | `active` members of that club | `club_announcement` |
| Announcement published, type `global`/`academic`/`emergency` | all users | `announcement_published` |
| Club membership approved / rejected | the applicant | `club_invitation` |
| Event starting within 24 h | confirmed registrants | `event_reminder` |

The reminder is a scheduled job in the server process: every 5 minutes it scans for events starting in the next 24 hours whose `reminderSentAt` is unset, fans out, and stamps the field — idempotent, so a restart cannot double-send.

A `preferences` sub-document on the user (the shape the Settings form already collects, currently written to `localStorage`) gates delivery server-side. Without it the Settings page would be a form that lies, which Goal 3 forbids.

### Account lifecycle

- **Password change** requires the current password and revokes every refresh-token family for that user, signing out other devices.
- **Account deletion** cancels the user's registrations (freeing seats and promoting waitlisters), removes their memberships, and hard-deletes the user. It is **rejected with 409 while the user is the sole `president` of any club** — orphaning a club is a data-integrity hole that cannot be closed cleanly without transactions. The message names the clubs.
- **`rememberMe`** selects the refresh cookie's lifetime: 7 days when set, a session cookie when not. It is currently a declared field that nothing reads.

### Authentication

| Token | Lifetime | Storage | Contents |
|---|---|---|---|
| Access | 15 min | Angular memory only (a signal; never localStorage) | `sub`, `role`, `jti` |
| Refresh | 7 days | httpOnly, `SameSite=Lax`, `Secure` in production, `Path=/api/auth` | opaque random 32 bytes; only its SHA-256 hash is stored |

- `POST /api/auth/register` → hash with bcryptjs (cost 12), create user, issue pair.
- `POST /api/auth/login` → constant-time compare, issue pair. Rate-limited to 10 attempts per 15 min per IP+email.
- `POST /api/auth/refresh` → rotation: the presented token is revoked and a successor in the same `family` is issued. **Presenting an already-revoked token revokes the whole family** and returns `401`; that is the reuse-detection path.
- `POST /api/auth/logout` → revoke family, clear cookie.
- `GET /api/auth/me` → the session bootstrap the client currently lacks entirely. On app start the client calls refresh-then-me; failure means signed out. This replaces restoring a session from `localStorage`, which is what currently lets an unauthenticated visitor land inside the app as the demo user.
- **`club_admin` is no longer self-assignable at registration.** Public registration creates `student` or `faculty`; `club_admin` is granted by becoming a club president, and `admin` only by seed or by an existing admin. The current form lets anyone pick `club_admin` and receive the club-admin UI.

Role enforcement is server-side on every mutating route, plus ownership checks (an event may be edited by its organizer, a club president, or an admin). Client-side guards are a convenience, never the control.

### Realtime

Socket.io on the same origin, authenticated with the access token on the connection handshake. Each user joins a room keyed by user id; the notification service emits to that room when it creates a notification. The client's `realtime` feature flag turns the socket on; with it off the client falls back to an explicit poll. This replaces the current fake: a `setInterval` in a service `effect()` that mints random notifications every 30 seconds and keeps running after logout.

### Client changes

- **`src/app/core/api/`** — a thin `ApiClient` wrapping `HttpClient` with the `/api` base, plus `dto.ts` (wire shapes: ISO date strings) and `mappers.ts` (DTO→domain, parsing dates once at the boundary). The audit's point stands: the models declare `Date`, JSON delivers `string`, and today nothing converts.
- **Services** lose their `userId` parameters where the server knows the acting user, lose `getClubMembersSync`/`getPendingMembersSync` (impossible over HTTP), and derive their "my …" computed signals from `AuthService.currentUser()` instead of `MOCK_CURRENT_USER`.
- **Interceptor order is corrected** so the auth interceptor's 401 refresh queue runs *before* the error interceptor's logout — today the error interceptor logs the user out first, which makes the entire refresh mechanism dead code and turns every token expiry into a forced logout. `refreshTokenSubject` becomes a `ReplaySubject(1)` so a request that 401s after the refresh has emitted does not hang forever on `take(1)`.
- **Retry policy** narrows to idempotent methods (`GET`, `HEAD`, `OPTIONS`); `PUT`/`DELETE` leave the list because `DELETE /register` is not safe to repeat against a real server.
- **Routes** gain role guards on `events/new`, `events/:id/edit`, `clubs/new`, the missing `clubs/:id/edit`, and the missing `announcements/new` and `announcements/:id/edit` (whose links already exist in the UI and currently fall through the `**` wildcard to the dashboard). The wildcard becomes a real 404 page instead of a silent dashboard redirect, and `auth/login`/`auth/register` gain a guard that sends an already-authenticated user to the dashboard.
- **`BackgroundSyncService`** gets the API base URL it currently never joins to its relative paths, treats 401/403 as terminal, and surfaces a dropped mutation to the user instead of deleting it with a `console.error`.

### Configuration and origins

- Dev: `proxy.conf.json` maps `/api` and `/socket.io` to `http://localhost:3000`; `ng serve` is same-origin, so the refresh cookie is first-party and CSP stays `connect-src 'self'`.
- Prod: nginx proxies `/api` and `/socket.io` to the `api` service; the commented-out proxy blocks in `nginx.conf` are enabled and the CSP's hardcoded `https://api.campusconnect.episup.edu` entries are removed.
- **`angular.json` gains the missing `fileReplacements` on the production configuration.** Today only `staging` has them, so the production bundle ships `production: false` and `apiBaseUrl: 'http://localhost:3000/api'`, and the logger's production branch is unreachable.
- `docker-compose.yml` gains `mongo` and `api` services; the `nginx-proxy` service's broken bind mount (it mounts `./nginx.ssl.conf`, which is an empty *directory*, over `default.conf`) is fixed or the service removed.
- Secrets (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `MONGODB_URI`) come from the environment, validated at boot, and the server refuses to start in production with a default value.

## Testing

| Level | Tool | Database | Covers |
|---|---|---|---|
| Server integration | Jest + supertest | real MongoDB, isolated per worker | every endpoint: happy path, validation failure, 401 unauthenticated, 403 wrong role, 404 missing, 409 conflict |
| Server invariants | Jest | real MongoDB | concurrent registration at capacity, duplicate registration, waitlist promotion ordering, refresh-token reuse detection, cancel-then-rejoin |
| Client unit | Jest + `HttpTestingController` | none | each service issues the right request and maps the response; interceptor ordering; guards; DTO date mapping |
| E2E | Playwright | real MongoDB, seeded and reset per run | login with a real password, register for an event and see the count change after reload, waitlist, join a club requiring approval, admin approves it, role-based route denial, a11y scan on authenticated pages |

**Test database (my call, after measurement):** server tests connect to a real `mongod` at `MONGODB_URI`, each Jest worker using its own database named `campusconnect_test_${JEST_WORKER_ID}`, dropped in `afterAll`. Locally that is the installed MongoDB 9.0.2; in CI it is a `mongo:7` service container, which the e2e and a11y jobs also gain.

`mongodb-memory-server` was the first choice and was **measured and rejected**: on this machine it hung on its binary download past 400 s, twice. A test suite that cannot start without a network fetch is not a test suite.

Playwright runs against the same `mongod` on a dedicated `campusconnect_e2e` database that its global setup drops and reseeds, with the Express server and `ng serve` both started by Playwright's `webServer` configuration.

**The existing e2e suite is rewritten, not extended.** Four specs call `toHaveCount({min: 1})`, which takes a number and throws at runtime; several use `page.locator('text=A, text=B')`, which is not a selector list and matches a literal string; most assertions sit inside `if (await x.isVisible())` so they pass without asserting; `login.spec.ts` signs in as `club_admin@episup.edu`, which is not a seeded account, and asserts success. The a11y spec scans ten authenticated routes without signing in, so the auth guard redirects it and it audits the login page ten times.

Coverage gates rise to 80% statements on `server/src` and on `src/app/core`, enforced in CI. `ng test`'s karma builder, which cannot compile because `tsconfig.spec.json` declares jest types, is removed along with the dead karma/jasmine dependencies.

## What's Left to the Builder

- Exact zod schema shapes per endpoint, given the contract types.
- The `preferences` sub-document's exact field names, taken from the existing Settings form.
- Express error-to-status mapping table beyond the cases named above.
- The precise query shape for each list endpoint's filters, given the existing `*Filters` interfaces.
- Pagination clamping behavior (the current `paginate` echoes `page: 99` for an out-of-range page with an empty array; the builder picks clamp-to-last-page or 404 and applies it consistently).
- Seed content: derived from the existing `mock-data.ts` fixtures, with the broken references fixed — the seeded registrations currently point at `evt-1`/`evt-4`, which do not exist among the `evt-hackforge`-style ids, so "My Events" is permanently empty.
- ~~Whether to keep the demo-persona switcher.~~ **Settled:** `selectPersona` and `demoLoginAs` are deleted. They are an authentication bypass, and the seeded demo accounts give the same demo value through a real login. The login page keeps its listing of the four demo accounts and their password, gated behind `ENABLE_DEMO_LOGIN`, which is off in production.
- Exact CSV column sets for the admin exports.
- Whether a rejected club's resubmission clears the rejection reason or keeps a history.
