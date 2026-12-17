# CampusConnect

Campus events, clubs and announcements. Angular 18 client (`src/`) plus an Express 5 + MongoDB API (`server/`).
The browser and the API are **same-origin** (`/api`, `/socket.io`): `ng serve` proxies them in development and
nginx in production, so the httpOnly refresh cookie stays first-party.

## Run it locally

You need Node 22+ and a MongoDB at `127.0.0.1:27017` (or `docker compose up mongo`).

```bash
npm ci && npm --prefix server ci
cp server/.env.example server/.env        # then set the JWT secrets and SEED_DEMO_PASSWORD
npm --prefix server run seed -- --reset    # idempotent seed; refuses to run in production without --force
npm --prefix server run dev                # API on :3000
npm start                                  # client on :4200, proxied to the API
```

Seeded accounts (password = your `SEED_DEMO_PASSWORD`):

| Email | Role |
|---|---|
| `student@episup.edu` | student, plain club member |
| `president@episup.edu` | student, president of two clubs |
| `faculty@episup.edu` | faculty |
| `admin@episup.edu` | admin |

Public signup always creates a `student`. `club_admin` is not a stored role: it is derived from active
club memberships. Faculty and admin are granted by the seed or by an admin.

## Environment (server)

`PORT`, `MONGODB_URI`, `MONGODB_DB`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CLIENT_ORIGIN`, `SEED_DEMO_PASSWORD`,
`ENABLE_DEMO_LOGIN`, `TRUST_PROXY` (set to `1` behind nginx so the login rate limit sees real client IPs), `COOKIE_SECURE`.
With `NODE_ENV=production` the server refuses to start on the placeholder JWT secrets.

`COOKIE_SECURE` (`true` or `false`; anything else refuses to start) marks the refresh cookie `Secure`. It defaults to
`true` when `NODE_ENV=production` and `false` otherwise. Browsers refuse a `Secure` cookie set over plain HTTP (most
exempt only `localhost`), which signs the user out on every reload, so set it to `false` only where the site is served
over plain HTTP. `docker-compose.yml` ships no TLS terminator, so there it defaults to `false`; set
`COOKIE_SECURE=true` in `.env` once TLS terminates in front of nginx.

## Tests

| Command | What |
|---|---|
| `npm run test:ci` | client unit tests; `src/app/core` gate: 80% statements/lines, 70% branches |
| `npm --prefix server run test:ci` | server integration tests against a real MongoDB (one DB per Jest worker); gate: 80/80/70 |
| `npm run typecheck:spec` / `typecheck:e2e` | specs and e2e are type-checked, which catches invalid Playwright calls |
| `npm run e2e` | Playwright against the real API and `campusconnect_e2e` (dropped and reseeded each run) |

E2E accessibility gates on **critical** axe violations. Serious ones (colour contrast, label-content-name-mismatch,
nested-interactive) are still open and are reported as test annotations.

## Docker

```bash
cp .env.example .env     # set real secrets
docker compose up -d mongo api             # API on 127.0.0.1:3000: curl http://127.0.0.1:3000/api/health
npm --prefix server run seed -- --reset    # seeds the compose MongoDB (published on 127.0.0.1:27017)
npm start                                  # client on :4200, proxied to the API container
docker compose --profile prod up --build   # nginx + built client on :80, proxying /api and /socket.io
```

nginx sends the security headers (CSP with `frame-ancestors 'none'`, `X-Frame-Options`, `nosniff`, `Referrer-Policy`,
`Permissions-Policy`) from `nginx-security-headers.conf`, which is included in every location that sets its own
`add_header`, because such a location inherits none from the server block.

## Deployment

Not configured. The CI deploy and rollback jobs fail on purpose until a target exists.
