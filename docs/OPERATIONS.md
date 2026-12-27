# Operations Guide — Business Craft Guide

## Admin and browser sessions

Production administrators must confirm a fresh email code after every password sign-in. Test mail delivery before rollout. A failed delivery prevents sign-in. Each challenge lasts five minutes with five attempts and a one-minute resend interval. Local development can enable this with `REQUIRE_ADMIN_2FA=true`. This email check relies on inbox security. Plan a passkey or authenticator app for stronger protection.

Each account retains up to ten sign-ins. Each expires at the end of its initial refresh-token lifetime, seven days by default. Refreshing preserves the original deadline. Old production tokens without a session ID require a new sign-in. Account Settings → Active Sessions lists browser details, IP addresses and sign-in times. End a particular session there or use Sign Out Everywhere. Password changes, email changes and changes to administrator access invalidate prior sessions.

## Registration and privacy checks before deployment

- Configure SMTP or the Gmail API and verify a real delivery in staging. In production, new registrations require an emailed code. Without an email provider a new registration returns a service-unavailable response before creating an account. A delivery failure after account creation leaves a pending registration that can request a replacement code.
- Each verification code expires in 15 minutes. A new delivery invalidates the previous code. The resend interval is one minute. A pending account receives no session until verification, and initial sign-in is recorded at that point.
- Local development keeps immediate activation by default. To rehearse email verification locally, set `REQUIRE_EMAIL_VERIFICATION=true`. Keep `EXPOSE_DEV_OTP=false` outside disposable local tests. Production always enforces verification. Previously activated accounts keep their state, so review historical demo accounts separately before going live.
- Set the reverse proxy hop count to the actual deployment topology. The application defaults to zero trusted proxies. Suppress query strings and survey identifiers separately in any load balancer, proxy and monitoring service logs. The application request logger cannot control those logs.
- Use HTTPS, restricted backups and separate production and demo databases. The browser still stores session tokens locally. Before higher-risk deployment, prioritize passkeys and a reviewed migration to secure HTTP-only refresh cookies with appropriate origin and request-forgery controls.

## Overview

This document covers deployment, monitoring, backup/restore, and routine
operational tasks for the Business Craft Guide platform.

---

## 1. Environment Setup

Copy `server/.env.example` to `server/.env` and fill in every value with a
comment marked "required". Never commit `server/.env`.
The project includes `server/.env`; rotate its secrets before sharing or deploying the project.

When the production server is behind one reverse proxy, set `TRUST_PROXY=1` so
IP-based rate limits use the client address forwarded by that proxy.

```bash
cp server/.env.example server/.env
# Edit values — especially JWT_SECRET, GEMINI_API_KEY, SMTP_*, JazzCash, Zoom
```

Validate your environment before starting:

```bash
npm run check:env --prefix server
```

---

## 2. Local Development

```bash
npm run install:all    # install all dependencies
npm run seed           # seed MongoDB with demo data
npm run dev            # start API (port 5001) + client (port 5173) concurrently
npm test               # run server test suite
npm run build --prefix client  # production client build
```

---

## 3. Docker Deployment

### Build and run with Docker Compose

```bash
# First time: copy and fill both root and server env files
cp .env.example .env
cp server/.env.example server/.env

# Start MongoDB + API server + Nginx client (SPA + /api proxy)
docker compose up --build -d

# Bootstrap required production reference data (regions, sectors, templates, master tasks)
# Optionally pass BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD (12+ chars) for first admin
docker compose exec server npm run bootstrap:prod

# View logs
docker compose logs -f server client

# Stop
docker compose down

# Stop and delete MongoDB data volume
docker compose down -v
```

Both `server/Dockerfile` and `client/Dockerfile` use multi-stage builds running as non-root users (`bcg` and unprivileged Nginx UID 101). Secrets are injected via `env_file` at runtime — never baked into images. Static-host SPA rewrites are also included for Cloudflare Pages / Netlify (`client/public/_redirects`). Vercel Services routing is configured in the repository-root `vercel.json`.

### Vercel Services

The root `vercel.json` builds `client/` as the Vite frontend and `server/` as the Express API. Public `/api/*` requests are routed to the API; all other paths go to the client. The client calls `/api` on the same deployment origin, so no client-side service binding is needed.

Configure production environment variables in Vercel before deploying. At minimum, the API requires `MONGO_URI`, strong distinct `JWT_SECRET` and `JWT_REFRESH_SECRET` values, and `CLIENT_ORIGIN` set to the deployed HTTPS site origin. Set other integration variables only for integrations you enable. Vercel supplies its service-binding environment variables automatically; do not define those manually.

The API currently starts Agenda and optional WhatsApp reminder polling alongside its HTTP listener. Vercel Services run request-driven functions, not persistent background workers, so scheduled jobs and polling are not guaranteed to keep running in this configuration. Move those jobs to a Vercel Daemon or an external worker before relying on them in production.

> **Important:** Never run `npm run seed` in production (it aborts when `NODE_ENV=production` because it clears collections and seeds demo passwords). Always use `npm run bootstrap:prod` for fresh staging/production databases — it is idempotent and non-destructive.

### Health and readiness

The API exposes two probes:

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Liveness check — process alive, DB reachable |
| `GET /api/ready`  | Readiness check — DB connected + JWT_SECRET valid |

Docker Compose and the Dockerfile both configure `HEALTHCHECK` using `/api/ready`.

---

## 4. Continuous Integration

The `.github/workflows/ci.yml` pipeline runs on every push to `main` or `develop`
and on every pull request to `main`:

| Job | What it does |
|---|---|
| `server-test` | Spins up MongoDB, runs server lint/format, verifies idempotent `bootstrap:prod`, and runs `npm test --prefix server` |
| `client-build` | Runs client lint/format, unit tests, `npm run build --prefix client`, and uploads `dist/` artifact |
| `audit` | Fails the pipeline on high/critical vulnerabilities via `npm audit --audit-level=high` on server and client |

---

## 5. MongoDB Backup and Restore

### Backup (mongodump)

```bash
# Local
mongodump --uri="mongodb://localhost:27017/businesscraftguide" \
  --out="backups/$(date +%Y-%m-%d)"

# Docker Compose service
docker compose exec mongo mongodump \
  --db businesscraftguide \
  --out /tmp/backup
docker compose cp mongo:/tmp/backup ./backups/$(date +%Y-%m-%d)
```

### Restore

```bash
# Local
mongorestore --uri="mongodb://localhost:27017/businesscraftguide" \
  --drop backups/2026-11-27/businesscraftguide/

# Docker Compose
docker compose cp ./backups/2026-11-27 mongo:/tmp/restore
docker compose exec mongo mongorestore \
  --db businesscraftguide --drop /tmp/restore/businesscraftguide/
```

### Automated backups

For production, configure a daily cron job or use MongoDB Atlas automated backups.
Retain at least 30 days of daily snapshots. Test restores monthly.

---

## 6. MongoDB Indexes

The following indexes are created automatically on startup by `server/src/config/db.js`
and Mongoose schema definitions:

| Collection | Index | Purpose |
|---|---|---|
| `bookings` | `{ mentor: 1, slotKeys: 1 }` unique sparse | Prevent double booking |
| `bookings` | `{ mentor: 1, scheduledStartUtc: 1 }` | Mentor schedule queries |
| `bookings` | `{ founder: 1, createdAt: -1 }` | Founder booking history |
| `notificationlogs` | `{ userId: 1, type: 1, createdAt: 1 }` | Duplicate reminder suppression |
| `auditlogs` | `{ actor: 1, createdAt: -1 }` | Audit trail queries |

To verify indexes in the MongoDB shell:

```js
db.bookings.getIndexes()
db.auditlogs.getIndexes()
```

---

## 7. Compliance Job Queue (Agenda)

Statutory compliance reminders are processed via Agenda (MongoDB-backed job queue).
Job records are stored in the `agendaJobs` collection.

| Variable | Default | Description |
|---|---|---|
| `COMPLIANCE_SCAN_INTERVAL` | `every 1 hour` | Agenda repeat expression |

To inspect queued jobs:

```js
db.agendaJobs.find({ name: "compliance-deadline-scan" })
```

To trigger an immediate scan via admin API:

```
POST /api/compliance/scan/trigger   # Queues immediate Agenda job (or direct fallback)
POST /api/compliance/worker/run     # Runs compliance scan inline and returns summary
Authorization: Bearer <admin-token>
```

If Agenda fails to start (e.g. MongoDB not ready), the server falls back
automatically to the `setInterval`-based compliance worker.

---

## 8. Structured Logging (Pino)

All server logs are structured JSON in production, pretty-printed in development,
and silent in tests.

| Variable | Default | Description |
|---|---|---|
| `LOG_LEVEL` | `info` | pino log level: `trace`, `debug`, `info`, `warn`, `error`, `fatal` |

Every HTTP request is logged with a `X-Request-Id` header attached to the
response for tracing. Health and readiness probes are excluded from request logs.

Sensitive fields (`authorization`, `password`, `refreshToken`, `apiKey`) are
automatically redacted from all log output.

---

## 9. Error Tracking (Sentry — Optional)

Install `@sentry/node` in `server/` and set `SENTRY_DSN` in `server/.env` to enable Sentry error tracking.
Leave `SENTRY_DSN` empty to run without it. No code change is needed.

```bash
npm install --prefix server @sentry/node
# In server/.env:
SENTRY_DSN=https://examplePublicKey@o0.ingest.sentry.io/0
```

---

## 10. Mentor Availability Migration

If mentor profiles were created with legacy string time slots before the
structured availability format was introduced, run:

```bash
npm run migrate:mentors --prefix server           # live migration
npm run migrate:mentors --prefix server -- --dry-run  # preview only
```

---

## 11. Secret Rotation

When rotating secrets:

1. Generate a new secret: `openssl rand -hex 32`
2. Update `JWT_SECRET` and `JWT_REFRESH_SECRET` in `server/.env`
3. Restart the API process — all existing refresh tokens are automatically
   invalidated (users will need to log in again)
4. Update `GEMINI_API_KEY` in Google AI Studio and in `server/.env`

Never commit real secrets to version control.
