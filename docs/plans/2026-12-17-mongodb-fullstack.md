# CampusConnect MongoDB Full-Stack Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace CampusConnect's in-memory mock data layer with a MongoDB-backed Express API, rewire every Angular service and every lying UI handler to it, and fix the 52 reviewed defects.

**Architecture:** An Express 5 + Mongoose 8 server under `server/`, run by `tsx` with no build step, serving `/api` same-origin behind the `ng serve` proxy in development and nginx in production. A types-only `shared/api-contract.ts` is the single wire contract for both sides. Invariants rest on unique indexes and conditional atomic updates, because the target MongoDB is a standalone with no transactions.

**Tech Stack:** Express 5, Mongoose 8.24, zod, bcryptjs, jsonwebtoken, cookie-parser, express-rate-limit, Socket.io, tsx, Jest + supertest (server); Angular 18 signals + `HttpClient` + `HttpTestingController` (client); Playwright (e2e); MongoDB 9.0.2 local / `mongo:7` in CI.

**Spec:** `docs/specs/2026-12-17-mongodb-fullstack-design.md`, with the defect ledger at `docs/specs/2026-12-17-codebase-review.md`.

## Global Constraints

- **No multi-document transactions.** MongoDB is a standalone with no replica set. Every invariant holds through unique indexes and conditional single-document atomic updates. `session`/`startTransaction` must appear nowhere.
- **No native-addon dependencies.** `bcryptjs`, never `bcrypt`.
- **The server has no build step.** `tsx` runs it in dev, test and production; `tsc --noEmit` is the typecheck gate. Nothing writes to `server/dist`.
- **No mock fallback may survive in the running application.** `src/app/core/services/mock-data.ts` moves to `server/src/seed/fixtures.ts`; after Task 16 nothing under `src/app` imports it.
- **No UI handler may report success without a server call that succeeded.**
- **Identity comes from the access token, never from a request argument.** No endpoint accepts a `userId` naming the actor.
- **Every document serializes as `id: string`.** A global `toJSON` transform drops `_id` and `__v`. No DTO contains `_id`.
- **Dates cross the wire as ISO 8601 strings** and are parsed to `Date` exactly once, in `src/app/core/api/mappers.ts`.
- `users.role` is `'student' | 'faculty' | 'admin'` only. `club_admin` is derived from memberships and never stored.
- Angular stays strict (`strict`, `strictTemplates`, `noPropertyAccessFromIndexSignature`). The server uses the same `strict: true`.
- Existing SCSS, theming and markup stay unchanged except where a fix requires it.
- The access token lives in a signal in memory and never in `localStorage` or `sessionStorage`.

## Review Focus

Five input classes the spec implies and no task's happy path exercises. Each line's test is assigned to the task that owns the code.

1. **A non-ObjectId `:id`** — old bookmarks and the seeded slugs (`evt-hackforge`) will arrive at `GET /api/events/:id`. Mongoose throws `CastError`, which becomes a 500 unless mapped. Expected: `404`, never a stack trace. → Task 1 (error mapper) and Task 5 (route-level test).
2. **Concurrent registration for the last seat** — two simultaneous `POST /register` on an event with `maxCapacity - currentRegistrations === 1`. Expected: exactly one `confirmed`, the other `waitlisted` or `409`; `currentRegistrations` never exceeds `maxCapacity`. → Task 6.
3. **A refresh token replayed after logout or after rotation** — the classic stolen-cookie path. Expected: `401`, and the entire token family revoked so the thief's successor token dies too. → Task 3.
4. **Pagination and limit abuse** — `?page=99` on a 2-page result, `?limit=100000`, `?page=-1`, `?limit=0`. Expected: `limit` clamped to 100, `page` clamped to the last page, the response's `page` field reporting what was actually served, never the request's echo. → Task 5.
5. **An event whose `endDate` is at or before its `startDate`**, and an event edited to a capacity below its current registrations. Expected: `400` for the first, `409` naming the count for the second — not a silently broken event. → Task 5.

---

## File Structure

| Path | Responsibility |
|---|---|
| `shared/api-contract.ts` | Wire DTOs and literal unions. Types only, no runtime values except `const` unions. Imported by both apps. |
| `server/package.json`, `server/tsconfig.json`, `server/jest.config.ts`, `server/.env.example` | Server project setup. |
| `server/src/index.ts` | Composition root: env → db → app → listen → socket → scheduler. |
| `server/src/app.ts` | `createApp(deps)` returning an Express app without listening. Everything testable goes through it. |
| `server/src/config/env.ts` | zod-validated environment; refuses default secrets when `NODE_ENV=production`. |
| `server/src/db/connect.ts` | Mongoose connection, `toJSON` plugin, index sync. |
| `server/src/lib/api-error.ts` | `ApiError` and the status mapping. |
| `server/src/middleware/*.ts` | `requireAuth`, `requireRole`, `requireClubRole`, `validate`, `errorHandler`, `audit`. |
| `server/src/models/*.ts` | One Mongoose schema per collection. |
| `server/src/modules/<domain>/` | `*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.schema.ts`. |
| `server/src/realtime/socket.ts` | Socket.io server, per-user rooms. |
| `server/src/jobs/reminders.ts` | The 5-minute event-reminder scan. |
| `server/src/seed/fixtures.ts`, `server/src/seed/seed.ts` | Fixtures moved from `mock-data.ts`; idempotent seeding. |
| `server/tests/**` | supertest integration tests, one file per module plus `invariants.test.ts`. |
| `src/app/core/api/api-client.service.ts`, `dto.ts`, `mappers.ts` | Client HTTP boundary and the one place dates are parsed. |
| `src/app/core/services/*.ts` | Existing services, bodies replaced with HTTP calls. |
| `src/app/features/**`, `src/app/layout/**` | Handlers rewired; lying handlers deleted or made real. |
| `proxy.conf.json`, `angular.json`, `nginx.conf`, `docker-compose.yml`, `Dockerfile.api`, `.github/workflows/ci.yml` | Same-origin wiring, build config, CI. |
| `e2e/**` | Rewritten against the real stack. |

---

## Task 1: Server skeleton, environment, error handling

**Files:**
- Create: `shared/api-contract.ts`, `server/package.json`, `server/tsconfig.json`, `server/jest.config.ts`, `server/.env.example`, `server/src/app.ts`, `server/src/index.ts`, `server/src/config/env.ts`, `server/src/db/connect.ts`, `server/src/lib/api-error.ts`, `server/src/middleware/error-handler.ts`, `server/src/middleware/validate.ts`
- Create: `server/tests/helpers/db.ts`, `server/tests/helpers/app.ts`
- Test: `server/tests/app.test.ts`
- Modify: `tsconfig.json` (add `"@contract"` path), `tsconfig.app.json` and `tsconfig.spec.json` (include `shared/**/*.ts`), `.gitignore` (add `server/node_modules`, `.mongo-data/`, `playwright-report/`, `test-results/`, `*.tsbuildinfo`)

**Interfaces:**
- Produces: `createApp(): express.Express`; `ApiError` with `constructor(status: number, code: string, message: string, details?: unknown)` and statics `notFound(code, msg)`, `conflict`, `forbidden`, `unauthorized`, `badRequest`; `validate(schemas: {body?, query?, params?})` returning an Express middleware that replaces `req.body`/`req.query`/`req.params` with the parsed values; `env` typed object; `connectDb(uri: string, dbName: string): Promise<void>`; test helpers `withDb()` and `testApp()`.
- Produces for every later task: the wire contract. Define in `shared/api-contract.ts`: `IsoDate = string`; `UserRole = 'student' | 'faculty' | 'admin' | 'club_admin'` (the last kept only for template compatibility and never stored); `MemberRole = 'member' | 'officer' | 'president'`; `ClubApprovalStatus = 'pending' | 'approved' | 'rejected'`; `ApiErrorDto { code: string; message: string; details?: unknown }`; `PaginatedDto<T> { data: T[]; total: number; page: number; limit: number; totalPages: number }`; and `UserDto`, `EventDto`, `ClubDto`, `MembershipDto`, `RegistrationDto`, `AnnouncementDto`, `NotificationDto`, `AuditLogDto`, `AdminStatsDto`, `MeDto`, `AuthResponseDto`, `NotificationPreferencesDto` — each mirroring the corresponding interface in `src/app/core/models/index.ts` with every `Date` replaced by `IsoDate`, plus the viewer-specific fields the spec names.

- [ ] **Step 1: Write the failing tests** in `server/tests/app.test.ts`

```ts
describe('app', () => {
  it('GET /api/health returns 200 with { status: "ok", db: "connected" }');
  it('GET /api/does-not-exist returns 404 with code "NOT_FOUND"');
  it('maps a thrown ApiError to its status and { code, message }');
  it('maps a Mongoose CastError to 404 NOT_FOUND, not 500');     // Review Focus 1
  it('maps a Mongo duplicate-key error (11000) to 409 CONFLICT');
  it('returns 400 VALIDATION_ERROR with a details array when a zod schema rejects the body');
  it('never includes a stack trace in the response body when NODE_ENV is production');
});
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd server && npm test -- app.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Create the server project**

`server/package.json` with scripts `dev` (`tsx watch src/index.ts`), `start` (`tsx src/index.ts`), `seed` (`tsx src/seed/seed.ts`), `typecheck` (`tsc --noEmit`), `test` (`jest`), `test:ci` (`jest --ci --coverage`). Dependencies: `express@^5`, `mongoose@^8.24`, `zod`, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `cors`, `helmet`, `express-rate-limit`, `socket.io`. Dev: `tsx`, `typescript`, `jest`, `ts-jest`, `supertest`, `@types/*`. `server/tsconfig.json` sets `strict: true`, `module: commonjs`, `noEmit: true`, and `paths: { "@contract": ["../shared/api-contract.ts"] }`.

- [ ] **Step 4: Implement `env`, `ApiError`, `errorHandler`, `validate`, `connectDb`, `createApp`**

`env` parses `PORT`, `MONGODB_URI`, `MONGODB_DB`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CLIENT_ORIGIN`, `NODE_ENV`, `SEED_DEMO_PASSWORD`, `ENABLE_DEMO_LOGIN` and throws if a JWT secret still equals the `.env.example` placeholder while `NODE_ENV === 'production'`. `connectDb` registers a global Mongoose plugin whose `toJSON` transform sets `ret.id = ret._id.toString()` and deletes `_id` and `__v`. `createApp` wires `helmet`, `cookieParser`, `express.json`, the health route, the 404 catch-all and `errorHandler` last.

- [ ] **Step 5: Write the test helpers**

`withDb()` connects to `${MONGODB_URI}/campusconnect_test_${process.env.JEST_WORKER_ID}` in `beforeAll`, drops the database in `afterAll`, and clears all collections in `afterEach`. `testApp()` returns a supertest agent over `createApp()`.

- [ ] **Step 6: Run the tests**

Run: `cd server && npm test -- app.test.ts`
Expected: PASS, 7 tests.

- [ ] **Step 7: Commit**

```bash
git add shared server tsconfig.json tsconfig.app.json tsconfig.spec.json .gitignore
git commit -m "feat(server): express skeleton, env validation, error mapping, wire contract"
```

---

## Task 2: Mongoose models, indexes, and the seed

**Review:** per-task — persisted format

**Files:**
- Create: `server/src/models/{user,event,registration,club,membership,announcement,notification,refresh-token,audit-log}.model.ts`, `server/src/models/index.ts`, `server/src/seed/fixtures.ts`, `server/src/seed/seed.ts`
- Test: `server/tests/models.test.ts`, `server/tests/seed.test.ts`
- Modify: none yet — `src/app/core/services/mock-data.ts` is deleted in Task 16, after the client stops importing it.

**Interfaces:**
- Consumes: `connectDb` from Task 1.
- Produces: the nine models, exported from `server/src/models/index.ts`. Field names match `shared/api-contract.ts` exactly, with `ObjectId` where the DTO has a `string` id. `Event` additionally carries `reminderSentAt?: Date`. `Club` carries `approvalStatus: 'pending' | 'approved' | 'rejected'`, `rejectionReason?: string`, `createdBy: ObjectId`. `User` carries `passwordHash: string` (with `select: false`) and `preferences: NotificationPreferences`. `Registration` carries `waitlistPosition?: number` and `ticketCode: string`.
- Produces: `seed(opts: { reset: boolean }): Promise<void>` and `DEMO_ACCOUNTS: { email: string; role: UserRole }[]`.

- [ ] **Step 1: Write the failing tests**

```ts
// models.test.ts
it('serializes a document as { id } with no _id and no __v');
it('rejects a second registration for the same {eventId, userId} with code 11000');
it('rejects a second membership for the same {clubId, userId} with code 11000');
it('rejects a duplicate user email case-insensitively');          // store lowercased
it('never returns passwordHash from a plain find()');
it('expires a refresh token document via its TTL index on expiresAt');  // assert the index exists

// seed.test.ts
it('creates the four demo accounts with hashed, verifiable passwords');
it('creates every seeded registration against an event that exists');   // ledger C9
it('is idempotent: running it twice leaves the same document counts');
it('leaves every seeded event with currentRegistrations equal to its confirmed registration count');
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd server && npm test -- models seed`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the models** with the indexes named in the spec's data-model table

The unique compound indexes on `{eventId, userId}` and `{clubId, userId}` are load-bearing; they are what makes duplicate registration and duplicate membership impossible without a transaction.

- [ ] **Step 4: Move the fixtures**

Copy `src/app/core/services/mock-data.ts`'s `MOCK_USERS`, `MOCK_EVENTS`, `MOCK_CLUBS`, `MOCK_ANNOUNCEMENTS`, `MOCK_NOTIFICATIONS`, and the rich content arrays into `server/src/seed/fixtures.ts`, keeping the slug ids (`evt-hackforge`) as a `slug` field and letting Mongo assign `_id`. **Fix the broken references while moving**: the registrations seeded against `evt-1`/`evt-4` are repointed at real events, and `MOCK_NOTIFICATIONS`' `data.eventId` with them. Drop `MOCK_ADMIN_CLUB_APPROVALS`' fields with no home in the schema (`regCode`, `presidentDept`, `constitutionFile`) and seed two `pending` clubs instead. Seed `auditlogs` from `MOCK_ADMIN_AUDIT_LOGS` mapped onto the real shape.

- [ ] **Step 5: Implement `seed()`** — idempotent by `upsert` on a natural key (`email`, `slug`, `name`), recomputing `currentRegistrations`, `waitlistCount` and `memberCount` from the rows it wrote rather than trusting the fixture literals.

- [ ] **Step 6: Run the tests, then seed the dev database**

Run: `cd server && npm test -- models seed && npm run seed`
Expected: PASS, 10 tests; the seed prints the collection counts.

- [ ] **Step 7: Commit**

```bash
git add server/src/models server/src/seed server/tests
git commit -m "feat(server): mongoose models, indexes, idempotent seed from fixtures"
```

---

## Task 3: Authentication module

**Review:** per-task — authentication

**Files:**
- Create: `server/src/modules/auth/{auth.routes.ts,auth.controller.ts,auth.service.ts,auth.schema.ts}`, `server/src/lib/tokens.ts`
- Test: `server/tests/auth.test.ts`
- Modify: `server/src/app.ts` (mount `/api/auth`)

**Interfaces:**
- Consumes: `User`, `RefreshToken` models (Task 2); `ApiError`, `validate` (Task 1).
- Produces: `issueTokenPair(user, family?): Promise<{ accessToken: string; refreshToken: string; family: string }>`; `verifyAccessToken(token: string): { sub: string; role: UserRole; jti: string }`; `rotateRefreshToken(raw: string): Promise<{ user, accessToken, refreshToken }>` which throws `ApiError.unauthorized('TOKEN_REUSED')` after revoking the family when the presented token is already revoked.
- Produces endpoints: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/profile`, `PATCH /api/auth/password`, `DELETE /api/auth/account`.
- Produces `MeDto { user: UserDto; clubRoles: Record<string, 'member'|'officer'|'president'> }`.

- [ ] **Step 1: Write the failing tests**

```ts
it('registers a user, returns 201, sets an httpOnly refresh cookie, and returns an access token in the body');
it('stores only a hash: the response and the user document never contain the plaintext password');
it('forces role "student" on registration even when the body asks for "admin" or "faculty"');  // ledger M24
it('rejects a duplicate email with 409 EMAIL_TAKEN');
it('logs in with the correct password and rejects the wrong one with 401 INVALID_CREDENTIALS');
it('returns the same 401 code and a comparable response time for an unknown email and a wrong password');
it('rate-limits to 429 after 10 failed logins for the same email within the window');
it('refreshes using the cookie and issues a new refresh cookie whose value differs from the old one');
it('revokes the whole family and returns 401 TOKEN_REUSED when a rotated refresh token is replayed');  // Review Focus 3
it('returns 401 TOKEN_REUSED when a refresh token is replayed after logout');                            // Review Focus 3
it('GET /api/auth/me returns the user and a clubRoles map derived from memberships');
it('GET /api/auth/me returns 401 with no access token');
it('sets the refresh cookie Max-Age to 7 days when rememberMe is true and omits Max-Age when it is false');
it('PATCH /api/auth/password requires the current password and revokes every refresh family for that user');
it('DELETE /api/auth/account returns 409 SOLE_PRESIDENT naming the clubs when the user is the only president of one');
it('DELETE /api/auth/account cancels the user registrations, frees the seats, and deletes the user');
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd server && npm test -- auth.test.ts`
Expected: FAIL — 404 on every route.

- [ ] **Step 3: Implement `server/src/lib/tokens.ts`**

Access token: `jsonwebtoken.sign({ sub, role, jti }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' })`. Refresh token: 32 random bytes, base64url; only `sha256(raw)` is stored, alongside `family` (a uuid), `userId`, `expiresAt`. Rotation revokes the presented row and inserts a successor in the same family. A presented token whose row has `revokedAt` set triggers `RefreshToken.updateMany({ family }, { revokedAt: new Date() })` and the `TOKEN_REUSED` error.

- [ ] **Step 4: Implement the service, controller, routes and zod schemas**

bcryptjs cost 12. The cookie is `httpOnly`, `sameSite: 'lax'`, `path: '/api/auth'`, `secure` when `NODE_ENV === 'production'`. The login rate limiter keys on `ip + email`. Registration ignores any `role` in the body.

- [ ] **Step 5: Run the tests**

Run: `cd server && npm test -- auth.test.ts`
Expected: PASS, 16 tests.

- [ ] **Step 6: Commit**

```bash
git add server/src/modules/auth server/src/lib/tokens.ts server/tests/auth.test.ts server/src/app.ts
git commit -m "feat(server): auth with refresh rotation and reuse detection"
```

---

## Task 4: Authorization middleware and the audit log

**Review:** per-task — security

**Files:**
- Create: `server/src/middleware/{require-auth.ts,require-role.ts,require-club-role.ts,audit.ts}`, `server/src/modules/audit/audit.service.ts`
- Test: `server/tests/authorization.test.ts`
- Modify: `server/src/app.ts`

**Interfaces:**
- Consumes: `verifyAccessToken` (Task 3), `Membership`, `AuditLog` models (Task 2).
- Produces: `requireAuth` populating `req.user = { id, role }`; `requireRole(...roles: UserRole[])`; `requireClubRole(clubIdFrom: (req) => string, ...roles: Array<'member'|'officer'|'president'>)` which also passes for `role === 'admin'`; `getClubRoles(userId): Promise<Record<string, MemberRole>>`; `recordAudit(actor, action, target, summary, category)`.
- Produces: a mounted router helper so later tasks only write `router.post('/', requireAuth, requireRole('faculty','admin'), ...)`.

- [ ] **Step 1: Write the failing tests**

```ts
it('rejects a request with no Authorization header with 401 UNAUTHENTICATED');
it('rejects a malformed or expired access token with 401, not 500');
it('rejects a token signed with the wrong secret with 401');
it('requireRole returns 403 FORBIDDEN for a student on an admin-only route');
it('requireClubRole allows a club president and rejects a plain member with 403');
it('requireClubRole allows a platform admin for any club');
it('requireClubRole returns 404 when the club id is not a valid ObjectId');   // Review Focus 1
it('recordAudit writes an auditlogs document with actorId, action, targetType, targetId and category');
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd server && npm test -- authorization.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the four middlewares and `recordAudit`**

- [ ] **Step 4: Run the tests**

Run: `cd server && npm test -- authorization.test.ts`
Expected: PASS, 8 tests.

- [ ] **Step 5: Commit**

```bash
git add server/src/middleware server/src/modules/audit server/tests/authorization.test.ts
git commit -m "feat(server): authorization middleware and audit log"
```

---

## Task 5: Events module

**Files:**
- Create: `server/src/modules/events/{events.routes.ts,events.controller.ts,events.service.ts,events.schema.ts}`
- Test: `server/tests/events.test.ts`
- Modify: `server/src/app.ts`

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces: `GET /api/events` (filters `category`, `status`, `search`, `clubId`, `dateFrom`, `dateTo`, `page`, `limit`, `sortBy`, `sortOrder`), `GET /api/events/:id`, `POST /api/events`, `PATCH /api/events/:id`, `DELETE /api/events/:id`, `GET /api/events/mine`, `GET /api/clubs/:clubId/events`.
- Produces: `listEvents(filters, viewer): Promise<PaginatedDto<EventDto>>` and `toEventDto(event, viewer)` which adds `statusLabel`, `waitlistCount`, and the viewer's `ticketCode` when they hold a confirmed registration.

- [ ] **Step 1: Write the failing tests**

```ts
it('lists only published events for a student and includes the caller drafts for their organizer');  // ledger m8
it('applies the category, clubId and search filters');
it('clamps limit to 100 and page to the last page, reporting the page actually served');  // Review Focus 4
it('returns an empty data array with page 1 and total 0 for a collection with no matches');
it('returns 404 NOT_FOUND for an id that is not a valid ObjectId');          // Review Focus 1, ledger C7
it('returns 404 NOT_FOUND for a well-formed id with no document, never a different event');  // ledger C7
it('rejects event creation by a student with 403');
it('allows event creation by faculty and by a president of the named club');
it('rejects creation with endDate <= startDate with 400 INVALID_DATE_RANGE');  // Review Focus 5, ledger M22
it('rejects creation with maxCapacity 0 or negative with 400, and accepts null as unlimited');  // ledger M10
it('requires meetingUrl when isOnline is true');                              // ledger M22
it('allows the organizer to patch the event and rejects an unrelated student with 403');
it('rejects lowering maxCapacity below currentRegistrations with 409 CAPACITY_BELOW_REGISTERED');  // Review Focus 5
it('promotes waitlisted registrants and notifies them when maxCapacity is raised');
it('returns dates as ISO strings in the response body');
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd server && npm test -- events.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the module**

`search` uses the text index. Pagination clamps `limit` to `[1, 100]` and `page` to `[1, max(1, totalPages)]`, and the response reports the clamped `page`. Raising capacity promotes `delta` waitlisters in ascending `waitlistPosition` with one conditional `findOneAndUpdate` each, emitting `waitlist_promoted`.

- [ ] **Step 4: Run the tests**

Run: `cd server && npm test -- events.test.ts`
Expected: PASS, 15 tests.

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/events server/tests/events.test.ts server/src/app.ts
git commit -m "feat(server): events CRUD with filters, pagination clamping and capacity rules"
```

---

## Task 6: Registrations, capacity and waitlist

**Review:** per-task — concurrency

**Files:**
- Create: `server/src/modules/registrations/{registrations.routes.ts,registrations.controller.ts,registrations.service.ts}`
- Test: `server/tests/registrations.test.ts`, `server/tests/invariants.test.ts`
- Modify: `server/src/app.ts`

**Interfaces:**
- Consumes: Tasks 1–5.
- Produces: `POST /api/events/:id/register`, `DELETE /api/events/:id/register`, `GET /api/me/registrations`, `POST /api/events/:id/check-in` (organizer only, body `{ userId }`), `GET /api/events/:id/registrations` (organizer only).
- Produces: `register(eventId, userId)` returning `{ registration, promoted: boolean }` and `cancel(eventId, userId)` returning the promoted registration or `null`. **Neither takes the actor as an argument from the request body** — `userId` comes from `req.user.id`.

- [ ] **Step 1: Write the failing tests**

```ts
// registrations.test.ts
it('registers the caller and increments currentRegistrations by exactly one');
it('issues a ticketCode on a confirmed registration');
it('returns 409 ALREADY_REGISTERED on a second registration by the same user');
it('waitlists with an ascending waitlistPosition when the event is full and waitlistEnabled');
it('returns 409 EVENT_FULL when the event is full and waitlistEnabled is false');
it('treats maxCapacity null as unlimited and maxCapacity 0 as full');            // ledger M10
it('cancels by setting status to "cancelled", not by deleting the row');          // ledger M9
it('decrements currentRegistrations on cancelling a confirmed registration');
it('decrements waitlistCount on cancelling a waitlisted registration');           // ledger M10
it('promotes the lowest waitlistPosition on cancellation and emits waitlist_promoted');  // ledger M9
it('re-activates a cancelled registration in place rather than inserting a second row');
it('returns 404 for registering to a non-existent event');
it('returns 401 for registering with no token, and never accepts a userId from the body');
it('rejects check-in by a non-organizer with 403');

// invariants.test.ts
it('never exceeds maxCapacity when 20 users register concurrently for 5 seats');   // Review Focus 2
it('confirms exactly one of two concurrent registrations for the last seat');      // Review Focus 2
it('promotes exactly one person when two cancellations race');
it('leaves currentRegistrations equal to the confirmed row count after a concurrent storm');
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd server && npm test -- registrations invariants`
Expected: FAIL.

- [ ] **Step 3: Implement the service**

Claim the seat first with `Event.findOneAndUpdate({ _id, $expr: { $lt: ['$currentRegistrations', '$maxCapacity'] } }, { $inc: { currentRegistrations: 1 } }, { new: true })`, treating `maxCapacity: null` as an unconditional claim. A null result takes the waitlist branch. If the registration insert then fails, release the seat with a compensating `$inc: -1` before rethrowing. Map error 11000 to `409 ALREADY_REGISTERED`. Concurrency tests drive load with `Promise.all` over independent supertest agents.

- [ ] **Step 4: Run the tests**

Run: `cd server && npm test -- registrations invariants`
Expected: PASS, 18 tests.

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/registrations server/tests/registrations.test.ts server/tests/invariants.test.ts server/src/app.ts
git commit -m "feat(server): registrations with atomic capacity claim and waitlist promotion"
```

---

## Task 7: Clubs, memberships and the approval lifecycle

**Review:** per-task — concurrency

**Files:**
- Create: `server/src/modules/clubs/{clubs.routes.ts,clubs.controller.ts,clubs.service.ts,clubs.schema.ts}`
- Test: `server/tests/clubs.test.ts`
- Modify: `server/src/app.ts`

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces: `GET /api/clubs`, `GET /api/clubs/:id`, `POST /api/clubs`, `PATCH /api/clubs/:id`, `DELETE /api/clubs/:id`, `POST /api/clubs/:id/join`, `DELETE /api/clubs/:id/join`, `GET /api/clubs/:id/members`, `GET /api/clubs/:id/members/pending`, `PATCH /api/clubs/:id/members/:membershipId` (body `{ status: 'active' | 'rejected' }`), `GET /api/me/clubs`.
- Produces: `toClubDto(club, viewer)` adding `isJoined` and the viewer's membership role.

- [ ] **Step 1: Write the failing tests**

```ts
it('creates a club with approvalStatus "pending" for a student and "approved" for an admin');
it('hides pending clubs from the list for everyone except their creator and admins');
it('shows a pending club to its creator with its approvalStatus');
it('joins a public club with requiresApproval false, producing an active membership immediately');
it('joins a club with requiresApproval true, producing a pending membership that does not raise memberCount');  // ledger C3
it('returns 409 ALREADY_MEMBER on a second join');
it('allows a president to approve a pending member and raises memberCount by exactly one');
it('allows a president to reject a pending member without raising memberCount');
it('rejects member approval by a plain member with 403');
it('leaves a club, lowering memberCount and removing the membership');
it('returns 409 SOLE_PRESIDENT when the only president tries to leave');
it('embeds isJoined true for a member and false for a non-member');
it('returns 404 for an id that is not a valid ObjectId');
it('keeps memberCount equal to the active membership count after 10 concurrent joins');
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd server && npm test -- clubs.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the module**

`memberCount` moves only by `$inc` tied to a membership transitioning into or out of `active`; the unique `{clubId, userId}` index makes a double join a 11000 error mapped to `409`. Club approval, handled in Task 10's admin routes, creates the president membership.

- [ ] **Step 4: Run the tests**

Run: `cd server && npm test -- clubs.test.ts`
Expected: PASS, 14 tests.

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/clubs server/tests/clubs.test.ts server/src/app.ts
git commit -m "feat(server): clubs, memberships and approval lifecycle"
```

---

## Task 8: Announcements module

**Files:**
- Create: `server/src/modules/announcements/{announcements.routes.ts,announcements.controller.ts,announcements.service.ts,announcements.schema.ts}`
- Test: `server/tests/announcements.test.ts`
- Modify: `server/src/app.ts`

**Interfaces:**
- Consumes: Tasks 1–4, 7 (`requireClubRole`).
- Produces: `GET /api/announcements` (filters `type`, `clubId`, `isPinned`, `page`, `limit`), `GET /api/announcements/:id`, `POST /api/announcements`, `PATCH /api/announcements/:id`, `DELETE /api/announcements/:id`, `GET /api/clubs/:clubId/announcements`.

- [ ] **Step 1: Write the failing tests**

```ts
it('lists pinned announcements first, then by publishAt descending');
it('excludes an announcement whose expireAt has passed');
it('excludes an announcement whose publishAt is in the future from a non-author');
it('rejects a student creating any announcement with 403');
it('allows faculty to create a global, academic or emergency announcement');
it('rejects a club officer creating a global or emergency announcement with 403');   // design authorization matrix
it('allows a club officer to create a club announcement for their own club and rejects another club with 403');
it('allows the author and an admin to edit, and rejects an unrelated faculty with 403');
it('returns 404 for an id that is not a valid ObjectId');
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd server && npm test -- announcements.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the module** per the spec's authorization matrix.

- [ ] **Step 4: Run the tests**

Run: `cd server && npm test -- announcements.test.ts`
Expected: PASS, 9 tests.

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/announcements server/tests/announcements.test.ts server/src/app.ts
git commit -m "feat(server): announcements with type-scoped authorization"
```

---

## Task 9: Notifications, preferences, fan-out and the reminder job

**Files:**
- Create: `server/src/modules/notifications/{notifications.routes.ts,notifications.controller.ts,notifications.service.ts}`, `server/src/jobs/reminders.ts`
- Test: `server/tests/notifications.test.ts`, `server/tests/reminders.test.ts`
- Modify: `server/src/app.ts`, `server/src/index.ts`, and the services from Tasks 5–8 to call `notify(...)` at the triggers in the spec's fan-out table

**Interfaces:**
- Consumes: Tasks 1–8.
- Produces: `GET /api/notifications` (paginated, **owner-scoped**), `GET /api/notifications/unread`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`, `DELETE /api/notifications/:id`, `GET /api/me/preferences`, `PATCH /api/me/preferences`.
- Produces: `notify(userIds: string[], n: Omit<NotificationDto,'id'|'userId'|'isRead'|'readAt'|'createdAt'>): Promise<void>` which filters recipients by their preferences and emits over the socket; `runReminderScan(now: Date): Promise<number>` returning how many events it stamped.

- [ ] **Step 1: Write the failing tests**

```ts
// notifications.test.ts
it('returns only the caller own notifications, never another user');                 // ledger M11
it('paginates: page 2 returns the next slice, not an empty array');                   // ledger M5
it('marks one as read and marks all as read, and both are owner-scoped');
it('returns 404 when marking another user notification as read');
it('fans out club_announcement to active members only, skipping pending and rejected');
it('fans out event_updated to confirmed and waitlisted registrants when the start date changes');
it('does not fan out event_updated when only the description changes');
it('skips a recipient whose preferences disable that notification type');             // design, settings page
it('PATCH /api/me/preferences persists and is reflected by GET');

// reminders.test.ts
it('creates an event_reminder for confirmed registrants of an event starting within 24 hours');
it('stamps reminderSentAt so a second scan sends nothing');                           // idempotent
it('ignores events outside the 24-hour window and cancelled events');
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd server && npm test -- notifications reminders`
Expected: FAIL.

- [ ] **Step 3: Implement the module, the fan-out calls, and the scan**

`runReminderScan` is a pure function of `now` so the test can drive it; `index.ts` schedules it on a 5-minute interval and nothing else calls it on a timer.

- [ ] **Step 4: Run the tests**

Run: `cd server && npm test -- notifications reminders`
Expected: PASS, 12 tests.

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/notifications server/src/jobs server/tests/notifications.test.ts server/tests/reminders.test.ts
git commit -m "feat(server): owner-scoped notifications, preference-gated fan-out, reminder job"
```

---

## Task 10: Admin module

**Review:** per-task — security

**Files:**
- Create: `server/src/modules/admin/{admin.routes.ts,admin.controller.ts,admin.service.ts}`
- Test: `server/tests/admin.test.ts`
- Modify: `server/src/app.ts`

**Interfaces:**
- Consumes: Tasks 1–9.
- Produces, all behind `requireAuth` + `requireRole('admin')`: `GET /api/admin/stats`, `GET /api/admin/clubs/pending`, `PATCH /api/admin/clubs/:id/approval` (body `{ status: 'approved' | 'rejected', reason?: string }`), `GET /api/admin/audit`, `GET /api/admin/users`, `PATCH /api/admin/users/:id/role`, `POST /api/admin/broadcast`, `GET /api/admin/export/users.csv`, `GET /api/admin/export/events.csv`.
- Produces `AdminStatsDto { totalUsers, totalEvents, upcomingEvents, totalClubs, pendingClubs, totalAnnouncements, totalRegistrations }`.

- [ ] **Step 1: Write the failing tests**

```ts
it('returns 403 for every /api/admin route when the caller is not an admin');
it('returns real counts from the collections, not literals');                        // ledger M8
it('lists pending clubs and approves one, creating a president membership for its creator');
it('rejects a club with a reason, notifies the creator, and allows resubmission back to pending');
it('writes an auditlogs entry for an approval, a rejection, a role grant and a broadcast');
it('broadcasts a global announcement and notifies every user');
it('grants and revokes the faculty and admin platform roles');
it('refuses to revoke the last remaining admin with 409 LAST_ADMIN');
it('streams users.csv with a header row and one row per user, and no passwordHash column');
it('escapes a comma and a quote inside a CSV field');
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd server && npm test -- admin.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the module.** Stats come from `countDocuments` and one aggregation; CSV is streamed with `text/csv` and RFC 4180 quoting.

- [ ] **Step 4: Run the tests**

Run: `cd server && npm test -- admin.test.ts`
Expected: PASS, 10 tests.

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/admin server/tests/admin.test.ts server/src/app.ts
git commit -m "feat(server): admin stats, club approval, audit, role grants, CSV export"
```

---

## Task 11: Socket.io realtime

**Files:**
- Create: `server/src/realtime/socket.ts`
- Test: `server/tests/realtime.test.ts`
- Modify: `server/src/index.ts`, `server/src/modules/notifications/notifications.service.ts`

**Interfaces:**
- Consumes: `verifyAccessToken` (Task 3), `notify` (Task 9).
- Produces: `createSocketServer(httpServer): Server` and `emitToUser(userId: string, event: 'notification', payload: NotificationDto): void`. The notification service calls `emitToUser` after each insert.

- [ ] **Step 1: Write the failing tests**

```ts
it('rejects a socket handshake with no access token');
it('rejects a handshake with an expired or wrongly signed token');
it('joins the authenticated user to a room named by their user id');
it('delivers a notification to its owner socket and to no other connected socket');
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd server && npm test -- realtime.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the socket server** with an auth middleware on the handshake.

- [ ] **Step 4: Run the tests**

Run: `cd server && npm test -- realtime.test.ts`
Expected: PASS, 4 tests.

- [ ] **Step 5: Commit**

```bash
git add server/src/realtime server/tests/realtime.test.ts server/src/index.ts
git commit -m "feat(server): socket.io per-user notification rooms"
```

---

## Task 12: Client API boundary and same-origin configuration

**Files:**
- Create: `src/app/core/api/{api-client.service.ts,dto.ts,mappers.ts}`, `proxy.conf.json`
- Test: `src/app/core/api/mappers.spec.ts`, `src/app/core/api/api-client.service.spec.ts`
- Modify: `angular.json` (production `fileReplacements`, serve `proxyConfig`), `src/environments/*.ts`, `src/index.html` (CSP), `src/app/core/config/runtime-config.service.ts`, `src/app/core/services/health-check.service.ts`

**Interfaces:**
- Consumes: `shared/api-contract.ts` (Task 1) via the `@contract` path.
- Produces: `ApiClient` with `get<T>(path, params?)`, `post<T>`, `patch<T>`, `del<T>`, each returning `Observable<T>` against the `/api` base and sending `withCredentials: true`; `toEvent(dto): Event`, `toClub`, `toUser`, `toAnnouncement`, `toNotification`, `toRegistration`, `toMembership`, `toPaginated<D,M>(dto, map)`.

- [ ] **Step 1: Write the failing tests**

```ts
// mappers.spec.ts
it('parses every ISO date field into a Date instance');                 // ledger M16
it('leaves an optional absent date undefined rather than Invalid Date');
it('maps a paginated DTO preserving total, page, limit and totalPages');
it('round-trips a tag array and a nested agenda entry unchanged');

// api-client.service.spec.ts
it('prefixes the path with /api and sends withCredentials');
it('serializes params, omitting undefined and null values');
it('drops a param whose value is an empty string');
```

- [ ] **Step 2: Run them and watch them fail**

Run: `npx jest src/app/core/api`
Expected: FAIL.

- [ ] **Step 3: Implement `ApiClient`, `dto.ts` (re-exporting from `@contract`) and `mappers.ts`.**

- [ ] **Step 4: Fix the configuration**

`angular.json`: add `fileReplacements` to the **production** configuration mapping `src/environments/environment.ts` → `environment.prod.ts` (ledger C12), and `"proxyConfig": "proxy.conf.json"` to the serve target. `proxy.conf.json` maps `/api` and `/socket.io` to `http://localhost:3000`. Environments set `apiBaseUrl: '/api'` and `wsUrl: '/socket.io'` in every configuration — same-origin, so no absolute origin anywhere. `src/index.html`'s CSP `connect-src` becomes `'self'` with the hardcoded `api.campusconnect.episup.edu` entries removed (ledger M17); the `<meta http-equiv>` tags for `X-Frame-Options` and `X-XSS-Protection`, which browsers ignore, are deleted (ledger m12). `HealthCheckService` returns the real result instead of an unconditional `true` (ledger C11).

- [ ] **Step 5: Run the tests and the production build**

Run: `npx jest src/app/core/api && npx ng build --configuration production`
Expected: PASS; the build output must contain no occurrence of `localhost:3000` — verify with `grep -r "localhost:3000" dist/ || echo CLEAN`.

- [ ] **Step 6: Commit**

```bash
git add src/app/core/api proxy.conf.json angular.json src/environments src/index.html src/app/core/config src/app/core/services/health-check.service.ts
git commit -m "feat(client): api boundary, dto mappers, same-origin config, prod file replacements"
```

---

## Task 13: AuthService, interceptors, guards and routes

**Review:** per-task — authentication

**Files:**
- Modify: `src/app/core/services/auth.service.ts`, `src/app/core/interceptors/{auth.interceptor.ts,error.interceptor.ts,retry-timeout.interceptor.ts,http-interceptor-providers.ts,index.ts}`, `src/app/core/guards/auth.guard.ts`, `src/app/app.config.ts`, `src/app/app.routes.ts`
- Create: `src/app/core/guards/guest.guard.ts`, `src/app/features/not-found/not-found.component.ts`
- Test: `src/app/core/services/auth.service.spec.ts` (rewritten), `src/app/core/interceptors/*.spec.ts` (rewritten), `src/app/core/guards/auth.guard.spec.ts` (extended)

**Interfaces:**
- Consumes: `ApiClient` (Task 12); the auth endpoints (Task 3).
- Produces: `AuthService` with `accessToken = signal<string|null>(null)` (memory only), `currentUser = signal<User|null>(null)`, `clubRoles = signal<Record<string,MemberRole>>({})`, `bootstrap(): Promise<void>` (refresh then `/me`), `login(credentials)`, `register(data)`, `logout()`, `refreshToken()`, `updateProfile`, `changePassword(current, next)`, `deleteAccount()`, `hasRole`, `canManageClub(clubId)`. `isClubAdmin()` becomes `Object.keys(clubRoles()).length > 0`.
- Produces: `guestGuard` redirecting an authenticated user from `/auth/*` to `/dashboard`.

- [ ] **Step 1: Write the failing tests**

```ts
it('starts with no user and no token, and does not sign anyone in when storage is empty');   // ledger C5
it('bootstrap() calls POST /api/auth/refresh then GET /api/auth/me and populates the user');
it('bootstrap() leaves the user null when refresh returns 401');
it('login() posts the credentials and stores the access token only in memory, never in localStorage');  // ledger C4
it('logout() calls POST /api/auth/logout and clears the user even if the call fails');
it('authGuard redirects to /auth/login when there is no user');
it('guestGuard redirects an authenticated user away from /auth/login');

// interceptor ordering — ledger C10
it('on 401 refreshes the token and retries the original request once, without logging out');
it('logs out only after the refresh itself fails');
it('queues concurrent 401s behind a single refresh and replays them all');
it('replays a request that 401s after the refresh already emitted, instead of hanging');     // ReplaySubject
it('does not retry a POST, PATCH or DELETE on 503');                                          // ledger M13
it('retries a GET on 503 up to MAX_RETRIES times');                                           // ledger m7
it('honours a Retry-After header on 429');
```

- [ ] **Step 2: Run them and watch them fail**

Run: `npx jest src/app/core/services/auth src/app/core/interceptors src/app/core/guards`
Expected: FAIL.

- [ ] **Step 3: Rewrite `AuthService` against the API.** Delete `MOCK_CURRENT_USER`, `MOCK_USERS`, `DEMO_PASSWORD`, `selectPersona`, `demoLoginAs` and the `cc_signed_out` flag. Session restoration is `bootstrap()`, run from `APP_INITIALIZER`.

- [ ] **Step 4: Fix the interceptor chain.** Register the order `Auth, Retry, Loading, Error` in `app.config.ts` so the auth interceptor's 401 handling is outer to the error interceptor's logout; delete the now-duplicate `http-interceptor-providers.ts` and make `index.ts` the single export (ledger M13). `refreshTokenSubject` becomes `ReplaySubject<string|null>(1)`. `RETRYABLE_METHODS` becomes `['GET','HEAD','OPTIONS']`. The loading counter decrements in `finalize` so an error cannot leak it.

- [ ] **Step 5: Fix the routes.** Add `roleGuard`-backed guards per the spec's authorization matrix to `events/new`, `events/:id/edit`, `clubs/new`; add the missing `clubs/:id/edit`, `announcements/new`, `announcements/:id/edit` (ledger M1, M2); add `guestGuard` to `auth/login` and `auth/register`; replace the `**` → dashboard redirect with `NotFoundComponent` (ledger M1).

- [ ] **Step 6: Run the tests**

Run: `npx jest src/app/core`
Expected: PASS, 14 new tests plus the existing guard tests.

- [ ] **Step 7: Commit**

```bash
git add src/app/core src/app/app.config.ts src/app/app.routes.ts src/app/features/not-found
git commit -m "feat(client): real auth service, corrected interceptor order, role-guarded routes"
```

---

## Task 14: Event, club, announcement and notification services

**Files:**
- Modify: `src/app/core/services/{event,club,announcement,notification}.service.ts`
- Test: the four existing spec files, rewritten against `HttpTestingController`

**Interfaces:**
- Consumes: `ApiClient`, mappers (Task 12); `AuthService.currentUser` (Task 13); the endpoints from Tasks 5–9.
- Produces: the same public method names **minus every `userId` parameter** — `registerForEvent(eventId)`, `cancelRegistration(eventId)`, `joinClub(clubId)`, `leaveClub(clubId)`, `getMyClubs()`, `getMyOrganizedEvents()`. `getClubMembersSync`/`getPendingMembersSync` are deleted; callers use the async forms. `NotificationService` exposes `notifications`, `unreadCount`, and `connectRealtime()`.

- [ ] **Step 1: Write the failing tests**

```ts
it('getEvents issues GET /api/events with the filters as query params and maps the response');
it('getEvent returns null for a 404 instead of a different event');                  // ledger C7
it('registerForEvent posts to /api/events/:id/register with no userId in the body'); // ledger C1
it('cancelRegistration deletes /api/events/:id/register and refreshes the cached event');
it('myRegistrations follows AuthService.currentUser, returning empty when signed out');  // ledger M12
it('joinClub posts to /api/clubs/:id/join and reflects the returned membership status'); // ledger C3
it('getNotifications returns the server page, and page 2 is not empty');              // ledger M5
it('unreadCount counts only the signed-in user notifications');                       // ledger M11
it('markAsRead patches /api/notifications/:id/read and updates the cache');
it('connectRealtime pushes a socket notification into the signal');
it('does not start any timer on construction');                                       // ledger M7
```

- [ ] **Step 2: Run them and watch them fail**

Run: `npx jest src/app/core/services`
Expected: FAIL.

- [ ] **Step 3: Rewrite the four services.** Every `MOCK_*` import is removed; the "my …" computed signals read `AuthService.currentUser()`; the `setInterval` in `NotificationService`'s `effect()` is deleted and replaced by `connectRealtime()`, called once from the app shell.

- [ ] **Step 4: Run the tests**

Run: `npx jest src/app/core/services`
Expected: PASS, 11 new tests plus the rewritten existing ones.

- [ ] **Step 5: Commit**

```bash
git add src/app/core/services
git commit -m "feat(client): event, club, announcement and notification services over http"
```

---

## Task 15: Events, clubs and announcements features

**Files:**
- Modify: `src/app/features/events/{events.component.ts,event-detail/event-detail.component.ts,event-form/event-form.component.ts}`, `src/app/features/clubs/{clubs.component.ts,club-detail/club-detail.component.ts,club-form/club-form.component.ts}`, `src/app/features/announcements/{announcements.component.ts,announcement-detail/announcement-detail.component.ts,announcement-form/announcement-form.component.ts}`
- Test: `src/app/features/events/events.component.spec.ts` (extended), create `event-detail.component.spec.ts`, `event-form.component.spec.ts`, `clubs.component.spec.ts`, `club-detail.component.spec.ts`

**Interfaces:**
- Consumes: the services from Task 14.

- [ ] **Step 1: Write the failing tests**

```ts
it('confirmRsvp calls EventService.registerForEvent and shows the returned ticket code');  // ledger C1
it('confirmRsvp shows the waitlist position when the server waitlists the caller');
it('confirmRsvp surfaces a server error instead of a success toast');                      // anti-goal
it('disables the RSVP button while the request is in flight');
it('renders a not-found view when the route id matches no event, and fabricates no id');   // ledger C6
it('hides the organizer tools from a student');                                            // ledger C8
it('joinClub calls ClubService.joinClub and renders "Pending approval" for an approval-gated club');  // ledger C3
it('unsubscribes from queryParams on destroy');                                            // ledger M6
it('rejects a form whose endDate is not after its startDate');                             // ledger M22
it('requires meetingUrl when isOnline is checked');                                        // ledger M22
it('rejects a maxCapacity below 1');                                                       // ledger M22
it('rejects a social link that is not a URL');                                             // ledger M22
it('prevents a double submit while the form is saving');
```

- [ ] **Step 2: Run them and watch them fail**

Run: `npx jest src/app/features/events src/app/features/clubs`
Expected: FAIL.

- [ ] **Step 3: Rewire the handlers.** Delete the `|| 'evt-hackforge'` and `|| 'club-aiml'` fallbacks and add a not-found branch; delete the `|| true` in the organizer-tools `*ngIf`; delete the hardcoded agenda, speakers and social links now that the API serves them; add `takeUntilDestroyed`; add the cross-field and conditional validators; add in-flight disabling.

- [ ] **Step 4: Run the tests**

Run: `npx jest src/app/features/events src/app/features/clubs src/app/features/announcements`
Expected: PASS, 13 new tests.

- [ ] **Step 5: Commit**

```bash
git add src/app/features/events src/app/features/clubs src/app/features/announcements
git commit -m "fix(client): real rsvp, real club join, not-found states, form validation"
```

---

## Task 16: Dashboard, calendar, notifications, profile, settings, admin, layout

**Files:**
- Modify: `src/app/features/{dashboard,calendar,notifications,profile,settings,admin}/*.component.ts`, `src/app/layout/{layout.component.ts,sidenav/sidenav.component.ts}`, `src/app/core/services/background-sync.service.ts`, `src/app/core/error-handler/global-error-handler.ts`, `src/app/app.config.ts`
- Delete: `src/app/core/services/mock-data.ts`, `src/app/app.component.html`
- Test: create `calendar.component.spec.ts`, `admin.component.spec.ts`, `settings.component.spec.ts`, `notifications.component.spec.ts`

**Interfaces:**
- Consumes: every service from Tasks 13–14; the admin endpoints from Task 10.

- [ ] **Step 1: Write the failing tests**

```ts
it('calendar prevMonth and nextMonth rebuild the grid for the adjacent month');       // ledger M23
it('calendar renders the signed-in user registered events in the correct day cells');
it('calendar rsvp calls the service rather than showing a toast');                    // ledger C2
it('dashboard cancelRegistration and joinClub call their services');                  // ledger C2
it('notifications page 2 renders the second page of results');                        // ledger M5
it('notification click navigates to the linked event, club or announcement');         // ledger m5
it('calendar has no iCal subscribe button');                                          // design non-goal
it('settings exportData writes the user real events, clubs and notifications');       // ledger m3
it('settings changePassword calls the api and reports a wrong current password');     // ledger m4
it('settings preferences persist to the server, not to localStorage');
it('admin stats render the server counts');                                           // ledger M8
it('admin approve club calls the api and removes the row on success');
it('admin surfaces a failed action as an error, never alert()');
it('sidenav hides the admin link from faculty and club admins');                       // ledger M3
it('handles a rejected service call without an unhandled rejection');                  // ledger M4
```

- [ ] **Step 2: Run them and watch them fail**

Run: `npx jest src/app/features src/app/layout`
Expected: FAIL.

- [ ] **Step 3: Rewire the remaining features.** Build the calendar grid from `startOfMonth`/`endOfMonth` of a `currentMonth` signal. Delete the hardcoded `webcal://` subscribe button and its handler (design non-goal: a real feed needs capability-token auth for cookie-less external clients). Replace every `alert()` in the admin component with a toast plus a real call. Delete the four KPI literals, the 2FA action and the charter action; keep broadcast, export, approvals and the audit log against Task 10's endpoints. Render `SidenavComponent` in `LayoutComponent` or delete it (ledger m2) — whichever the layout actually needs; its admin link becomes `auth.isAdmin()` only. Wrap every service call in `try/catch` with a toast (ledger M4).

- [ ] **Step 4: Fix the remaining core defects.** `BackgroundSyncService` joins `apiBaseUrl` to its endpoints, treats 401/403 as terminal, and surfaces a dropped mutation through the toast service instead of deleting it silently (ledger M15); `app.config.ts` awaits `sync.init()`. `GlobalErrorHandler` stops sniffing for the word "Navigation" and tests the error type (ledger m10).

- [ ] **Step 5: Delete the mock layer**

Run: `grep -rn "mock-data" src/ || echo CLEAN`
Expected: CLEAN. Then delete `src/app/core/services/mock-data.ts` and the dead `src/app/app.component.html`.

- [ ] **Step 6: Run the full client suite and the typecheck**

Run: `npx jest && npx tsc -p tsconfig.app.json --noEmit && npx ng lint`
Expected: PASS, clean, clean.

- [ ] **Step 7: Commit**

```bash
git add src/app
git rm src/app/core/services/mock-data.ts src/app/app.component.html
git commit -m "fix(client): real calendar, admin, settings, notifications; delete mock layer"
```

---

## Task 17: Test infrastructure

**Files:**
- Modify: `jest.config.ts`, `tsconfig.spec.json`, `angular.json` (remove the karma `test` target, flip `skipTests` to false), `package.json` (add `jest-preset-angular` explicitly, remove karma and jasmine)
- Create: `tsconfig.e2e.json`
- Test: the configuration is its own proof — the commands below must pass

**Interfaces:**
- Consumes: the suites from every prior task.

- [ ] **Step 1: Declare `jest-preset-angular`** as a direct devDependency; `jest.config.ts` and `setup-jest.ts` both use it while only a transitive copy exists (ledger M20).

- [ ] **Step 2: Remove the dead karma path.** Delete the `test` target from `angular.json`, which points the karma builder at a `tsconfig.spec.json` declaring jest types and therefore cannot compile; remove `karma`, `karma-*`, `jasmine-core` and `@types/jasmine` from `package.json`. Set every schematic's `skipTests` to `false` (ledger M25).

- [ ] **Step 3: Type-check the e2e suite.** `tsconfig.e2e.json` includes `e2e/**/*.ts` with the Playwright types; add `typecheck:e2e` to the scripts. This is what would have caught the `toHaveCount({min:1})` defects (ledger M21, C13).

- [ ] **Step 4: Raise the coverage gates.** `jest.config.ts` sets 80% statements/lines and 70% branches for `src/app/core/**`; `server/jest.config.ts` sets 80% for `server/src/**`. Both run under `test:ci`.

- [ ] **Step 5: Verify**

Run: `npx tsc -p tsconfig.e2e.json --noEmit && npm run test:ci && cd server && npm run test:ci`
Expected: e2e types clean; both suites pass and meet their thresholds.

- [ ] **Step 6: Commit**

```bash
git add jest.config.ts tsconfig.spec.json tsconfig.e2e.json angular.json package.json server/jest.config.ts
git commit -m "chore(test): declare jest-preset-angular, drop karma, type-check e2e, raise coverage gates"
```

---

## Task 18: End-to-end suite against the real stack

**Files:**
- Rewrite: `e2e/{login,event-registration,club-join,admin,a11y}.spec.ts`
- Create: `e2e/fixtures/auth.ts`, `e2e/global-setup.ts`
- Modify: `playwright.config.ts`

**Interfaces:**
- Consumes: the running server (Task 1–11) and client (Tasks 12–16); `seed()` (Task 2).
- Produces: a `signedInAs(role)` fixture performing a real login against a seeded account.

- [ ] **Step 1: Write the failing specs**

```ts
// login.spec.ts
it('signs in with a seeded account and the real seeded password');
it('rejects a wrong password with a visible error and stays on /auth/login');          // ledger C4
it('redirects an unauthenticated visit to /dashboard to /auth/login');                 // ledger C5
it('keeps the session across a page reload');
it('signs out and then cannot reach /dashboard');

// event-registration.spec.ts
it('registers for an event and shows the ticket code');                                // ledger C1
it('shows the incremented registration count after a reload');                         // persistence proof
it('cancels the registration and the count returns to its previous value');
it('joins the waitlist for a full event and shows the position');

// club-join.spec.ts
it('joins an open club and sees it under My Clubs after a reload');                    // ledger C3
it('requests to join an approval-gated club and sees "Pending"');
it('a president approves the request and the member count rises');

// admin.spec.ts
it('denies /admin to a student, redirecting them away');                               // ledger M1
it('shows real counts to an admin');                                                   // ledger M8
it('approves a pending club and the club appears in the public list');

// a11y.spec.ts
it('has no critical or serious axe violations on each authenticated page');            // ledger M18
```

- [ ] **Step 2: Run them and watch them fail**

Run: `npx playwright test --project=chromium`
Expected: FAIL — the server is not configured in `webServer` yet.

- [ ] **Step 3: Configure the real stack.** `playwright.config.ts` gets two `webServer` entries — the API (`npm --prefix server start` with `MONGODB_DB=campusconnect_e2e`) and `ng serve` — and `reuseExistingServer: !process.env.CI` (ledger M18). `global-setup.ts` drops and reseeds `campusconnect_e2e`. Every `toHaveCount({min:1})` becomes `toHaveCount(n)` or `expect(locator.first()).toBeVisible()`; every `text=A, text=B` pseudo-selector becomes `getByRole`/`getByText` calls; **no assertion may sit inside an `if (await x.isVisible())`** (ledger C13, M18). The a11y spec signs in first (ledger M18).

- [ ] **Step 4: Run the suite**

Run: `npx playwright test --project=chromium`
Expected: PASS, 17 specs.

- [ ] **Step 5: Commit**

```bash
git add e2e playwright.config.ts
git commit -m "test(e2e): rewrite against the real api and database"
```

---

## Task 19: Containers, proxy and CI

**Files:**
- Create: `Dockerfile.api`
- Modify: `docker-compose.yml`, `nginx.conf`, `Dockerfile`, `.github/workflows/ci.yml`, `README.md`
- Delete: the empty `nginx.ssl.conf` directory

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Fix compose.** Add `mongo` (`mongo:7`, named volume, healthcheck) and `api` (built from `Dockerfile.api`, `depends_on: mongo`, env from `.env`) services; point `frontend-prod` at the `api` service; remove the obsolete `version:` key; fix the `nginx-proxy` service, whose bind mount of the empty `nginx.ssl.conf` *directory* over `default.conf` makes the container fail to start — provide a real file or drop the service (ledger C15, m11).

- [ ] **Step 2: Fix nginx.** Enable the commented-out `/api` and `/socket.io` proxy blocks, pointing them at `api:3000`, so `/api/*` no longer falls through `try_files` to `index.html` with a 200; set `connect-src 'self'` and remove the hardcoded external API origin; align the `Dockerfile` healthcheck path with compose's `/health` (ledger M17, m11).

- [ ] **Step 3: Fix CI.** Add a `mongo:7` service container to the `test`, `e2e` and `a11y` jobs; add a `typecheck` job running `tsc --noEmit` for the app, the spec config, the e2e config and the server (this is what makes C13 fail CI); add `npm --prefix server ci` and the server's `test:ci`; replace `npx http-server` with a declared dependency whose readiness is actually awaited, and start the API alongside it; replace the all-chunks-concatenated 500 KB bundle gate with a check of the initial bundle against `angular.json`'s budgets; add `workflow_dispatch` to the `on:` triggers so `rollback` is reachable; relabel the two deploy jobs as explicit placeholders per the owner's waiver (ledger M19).

- [ ] **Step 4: Update `README.md`** — the repository now holds a client and a server; document `npm --prefix server run seed`, the two dev processes, the demo accounts and their real passwords, and the required environment variables.

- [ ] **Step 5: Verify**

Run: `docker compose config && docker compose up -d mongo api && curl -fsS http://localhost:3000/api/health && docker compose down`
Expected: the config parses, both containers start, health returns `{"status":"ok"}`.

- [ ] **Step 6: Commit**

```bash
git add Dockerfile.api docker-compose.yml nginx.conf Dockerfile .github/workflows/ci.yml README.md
git rm -r nginx.ssl.conf
git commit -m "chore(infra): mongo and api services, api proxy, working ci"
```

---

## Task 20: Ledger closure

**Files:**
- Modify: `docs/specs/2026-12-17-codebase-review.md`

- [ ] **Step 1: Walk the ledger.** For each of the 15 CRITICAL, 25 MAJOR and 12 MINOR findings, add a **Resolved by** column naming the task and the commit, or move it to the Waivers table with a reason.

- [ ] **Step 2: Verify nothing is unaccounted for.** Every row must carry a task number or a waiver.

- [ ] **Step 3: Run the whole verification suite**

Run: `npx tsc -p tsconfig.app.json --noEmit && npx tsc -p tsconfig.e2e.json --noEmit && npm --prefix server run typecheck && npx ng lint && npm run test:ci && npm --prefix server run test:ci && npx ng build --configuration production && npx playwright test --project=chromium`
Expected: all green.

- [ ] **Step 4: Commit**

```bash
git add docs/specs/2026-12-17-codebase-review.md
git commit -m "docs: close the defect ledger"
```
