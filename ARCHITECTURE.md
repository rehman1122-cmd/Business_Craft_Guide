# Business Craft Guide — System Architecture

This document describes the **implemented** architecture of Business Craft Guide in this repository, along with operational boundaries and planned scaling considerations.

---

## 1. System Topology

```text
+----------------------------------+
|  React 18 SPA (Vite + Tailwind)  |
|  - Public SEO pages & calculators|
|  - Protected /app/* workspace    |
|  - Recharts + Helmet + DOMPurify |
+----------------+-----------------+
                 | HTTPS / REST (JWT Bearer + Refresh Token)
                 v
+----------------------------------+       +-----------------------------+
|  Express 4 API (Node.js 20+)     |------>| MongoDB / Mongoose 8        |
|  - Helmet dynamic CSP & CORS     |       | - BusinessProfile, Roadmap  |
|  - express-rate-limit            |       | - MasterTask DAG, UserTask  |
|  - Pino HTTP logger + requestId  |       | - MentorProfile, Booking    |
|  - Zod schema validation         |       | - ComplianceDeadline, Audit |
|  - JWT RBAC & ownership checks   |       | - agendaJobs collection     |
|  - Swagger UI (/api/docs)        |       +--------------+--------------+
|  - Optional Sentry hooks         |                      |
+---+---------------+--------------+                      |
    |               |                                     |
    |               +---> Agenda Job Queue <--------------+
    |                     (Compliance scan & retry;
    |                      fallback to setInterval)
    |
    +---> External Integrations (env-gated)
          - Gemini AI / OpenAI / DeepSeek (falls back to institutional engine)
          - JazzCash Hosted Checkout (HMAC-SHA256 verification; disabled by default)
          - Zoom S2S OAuth (waiting-room meeting provisioning on payment confirm)
          - Nodemailer SMTP (verification, OTP, brief & compliance dispatch)
```

---

## 2. Backend Layers (`server/src/`)

### 2.1 Application Entry & Middleware (`index.js`, `middleware/`)
- **Startup Guardrails**: When `NODE_ENV=production`, server startup exits immediately if `JWT_SECRET` is missing, under 32 characters, or matches known placeholder text.
- **Security Headers & CORS**: `helmet` dynamically configures `contentSecurityPolicy.directives.connectSrc` and CORS `allowedOrigins` from `CLIENT_ORIGIN`, `PUBLIC_API_URL`, and `ADDITIONAL_ALLOWED_ORIGINS`.
- **Observability**: `requestId` assigns `X-Request-Id` UUIDs; `requestLogger` logs structured HTTP requests with Pino (`LOG_LEVEL`, secret redaction on `authorization`, `password`, `refreshToken`, `apiKey`, silent when `NODE_ENV=test`). Optional Sentry hooks (`config/sentry.js`) dynamically import `@sentry/node` only when `SENTRY_DSN` is set.
- **Validation & Rate Limiting**: `middleware/validate.js` provides `validateBody`, `validateQuery`, and `validateParams` backed by `zod` across auth, roadmap, mentors, compliance, capex, users, advisor, and outreach routes. Strict rate limiters protect `/api/auth`, booking, OTP, forgot-password, and AI chat endpoints.
- **Probes & API Reference**: `GET /api/health` checks process liveness and Mongoose connection state; `GET /api/ready` verifies both database readiness and valid `JWT_SECRET` configuration; `/api/docs` serves interactive OpenAPI 3.0.3 documentation from `server/src/config/openapi.yaml`.

### 2.2 Authentication & Token Lifecycle (`routes/auth.js`, `models/User.js`, `models/AuditLog.js`)
- Access tokens are short-lived JWTs (`ACCESS_TOKEN_EXPIRY`, default `15m`).
- Refresh tokens (`JWT_REFRESH_SECRET`, default `7d`) are hashed/persisted per session to support rotation, `POST /api/auth/logout`, and `POST /api/auth/logout-all` revocation.
- Client `AuthContext.jsx` automatically refreshes expired access tokens transparently.
- Critical mutations (roadmap generation, sprint answers saved, task completion, booking creation/payment/refund, admin role changes, account deletion) write immutable entries to `AuditLog`, viewable via `GET /api/users/admin/audit-logs`.
- Account deletion executes inside a Mongoose transaction when MongoDB runs as a replica set and falls back to sequential retry-safe cleanup on local standalone MongoDB instances.

### 2.3 Core Domain Models (`server/src/models/`)
Note: All models are eagerly imported in `server/src/index.js` so Mongoose's schema registry is populated before any `.populate()` call runs.

- **`User` & `BusinessProfile`**: Account identity, normalized unique email, role (`admin`, `consultant`, `sme_owner`, `founder`, `mentor`), `lastActiveAt` cohort timestamp, linked `Region`, and saved business profile (`businessName`, `industry`, `stage`, `entityType`, `budgetRange`, `teamSize`).
- **`MasterTask` & `UserTask`**: Master roadmap curriculum (`30` seeded tasks across 4 stages) supporting `prerequisites` DAG edges, `filterTags`, and `sprintQuestions`. On intake (`POST /api/roadmap/intake`), eligible tasks are snapshotted into `UserTask` documents per user so future admin curriculum edits do not rewrite active user plans.
- **`MentorProfile` & `Booking`**: Advisor profiles with verified status, reviews/rating aggregation, and structured recurring `availability` (`weekday`, `startTime`, `endTime`, `timezone` UTC, with backward-compatible aliases synchronized in `pre('validate')`). `Booking` stores reserved UTC timestamps, normalized `slotKeys`, `paymentStatus`, `paymentExpiresAt`, consented `sprintBrief`, and Zoom meeting metadata.
- **`ComplianceDeadline` & `NotificationLog`**: Statutory filing rules (`title`, `agency`, `dueDate`, `sourceUrl`, `reviewedAt`, `active`, `applicabilityRules`, `reminderDays`) plus idempotent delivery records keyed by `idempotencyKey` (`compliance:<userId>:<deadlineId>:<milestone>`).
- **`CapexModel`, `Template`, `Sector`, `Region`, `Cluster`, `Outreach`, `GrantApplication`**: Feasibility lab persistence, sector line-item benchmarks, Pakistan regional clusters, and advisor outreach activity records.

---

## 3. Core Workflow Mechanics

### 3.1 Roadmap Generation, DAG Validation & 80% Stage Gating
- Admin task creation/updates (`POST / PUT /api/roadmap/admin/master-tasks`) run `detectCycleInTasks()` (`server/src/utils/dagValidator.js`) across all tasks to reject prerequisite cycles before persisting.
- **80% Stage Unlock Rule**: Stage $N$ tasks unlock only after at least 80% of mandatory tasks in Stage $N-1$ are completed (falling back to all tasks if a stage has zero mandatory tasks), plus any task-level `prerequisites` completed. Unlock thresholds are always computed server-side.
- **Server PDF Export**: `GET /api/roadmap/business-plan/export` compiles the founder's `BusinessProfile`, roadmap task progress, sprint answers, and latest `CapexModel` using `pdfkit` (`server/src/utils/pdfGenerator.js`), sanitizing text inputs, capping string lengths, and streaming binary `%PDF` directly to the HTTP response without writing files to disk.

### 3.2 Mentor Slots, Double-Booking Prevention & Integration Gates
- `generateMentorUtcSlots()` invokes `expireUnpaidBookings()` first to clear expired `PENDING_PAYMENT` holds (`slotKeys: []`, status `CANCELLED`), then expands recurring weekday availability windows against active bookings.
- Exclusive slot locking is enforced at the database layer via unique sparse compound index `{ mentor: 1, slotKeys: 1 }` on `Booking` (created/migrated on connect in `server/src/config/db.js`) in addition to overlap window checks (`409 Conflict`).
- Legacy string slots can be migrated via `server/src/scripts/migrateMentorAvailability.js` (`npm run migrate:mentors --prefix server`).
- Consultation booking remains locked behind `bookingWorkflowReady()` until JazzCash merchant credentials, Zoom S2S OAuth credentials, a valid HTTPS `BOOKING_TERMS_URL`, valid `CLIENT_ORIGIN`, and `MENTOR_PAYOUTS_MANUAL=true` are present.
- JazzCash return payloads validate HMAC-SHA256 signatures, merchant ID, reference, amount, and PKR currency before confirming payment and provisioning a waiting-room protected Zoom meeting. Refunds and mentor payouts are manually settled outside the platform and logged with external references in Admin.

### 3.3 Compliance Job Queue & Visibility Gate
- `startComplianceQueue()` schedules `compliance-deadline-scan` inside MongoDB collection `agendaJobs` via Agenda (`COMPLIANCE_SCAN_INTERVAL`, default `every 1 hour`, retry on error up to 3 attempts, Sentry error hook). If Agenda fails to initialize, `startComplianceWorker()` (`setInterval`) engages automatically.
- `GET /api/compliance/deadlines` filters strictly to rules that are `active: true`, have an official HTTPS `sourceUrl`, have `reviewedAt` within the past 180 days, and parse to a valid countdown via `computeDynamicDaysLeft()`. Incomplete rules remain visible only to admins in the **Hidden Deadlines Checklist**.

---

## 4. Frontend Architecture (`client/src/`)

- **Routing & Code Splitting (`App.jsx`)**: Route-level `React.lazy()` + `Suspense` splitting across public pages (`/`, `/toolkits`, `/about`, `/faq`, `/contact`, `/terms`, `/privacy`, `/refund-policy`, `/login`, `/register`) and `<Protected>` workspace routes (`/app/*`).
- **Theming & Styling**: Tailwind CSS with custom `pine` / `moss` / `sand` / `brass` palette and persistent dark mode (`ThemeContext.jsx`, `bcg_theme` pre-paint script in `index.html`).
- **SEO (`components/Seo.jsx`)**: Dynamic per-route titles, descriptions, canonical links, Open Graph/Twitter tags, optional Schema.org JSON-LD (`structuredData`), and automatic `noindex, nofollow` on gated `/app/*` routes and `404` pages paired with `client/public/robots.txt` and `client/public/sitemap.xml`.
- **Sanitization**: AI Advisor markdown rendering sanitizes all HTML through `DOMPurify`.

---

## 5. Scaling & Future Migration Notes

- If high-concurrency transactional workloads or automated split-payout escrow workflows are introduced later, moving transactional ledger tables (`bookings`, `user_tasks`, `payouts`) to PostgreSQL or a MongoDB replica set with multi-document ACID transactions and automated payment-provider webhooks should be scoped as a dedicated migration phase.
- The current architecture stores no generated PDFs or user uploads on local container filesystems, making the API container stateless behind a load balancer (`HEALTHCHECK` on `/api/ready`).
