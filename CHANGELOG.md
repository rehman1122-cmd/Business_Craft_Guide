# Changelog

All notable engineering changes to Business Craft Guide are documented in this file.

---

## Phase 5 — SEO & Documentation Overhaul
- **Added**:
  - [CHANGELOG.md](./CHANGELOG.md) summarizing platform improvements chronologically.
  - [CONTRIBUTING.md](./CONTRIBUTING.md) documenting setup, coding standards, zero-emoji policy, and verification workflow.
  - [docs/DEMO_SCRIPT.md](./docs/DEMO_SCRIPT.md) providing a structured walkthrough for founder, mentor, and admin flows.
- **Changed**:
  - Updated [README.md](./README.md) and [ARCHITECTURE.md](./ARCHITECTURE.md) to reflect the implemented MongoDB/Mongoose, Express, React 18, Agenda, Pino, Zod, PDFKit, and Swagger stack accurately.
  - Enhanced [client/src/components/Seo.jsx](./client/src/components/Seo.jsx) with `noindex` support for authenticated `/app/*` routes and `structuredData` Schema.org JSON-LD injection on the landing page.
  - Added `<Seo noindex />` tags to `Advisor.jsx`, `Models.jsx`, `ModelDetail.jsx`, `Outreach.jsx`, `Regions.jsx`, and `NotFound.jsx`, plus `noindex` across all protected workspace views.
  - Updated `client/index.html` fallback `<meta name="description">`, cleaned `client/public/robots.txt` (`Disallow: /app/` and `/api/`), and updated `client/public/sitemap.xml`.
  - Audited `client/src/pages/Landing.jsx` to replace unverified percentage claims and label hero cards, the CapEx simulator, idea blueprints, and planning outcome counters explicitly as illustrative targets/benchmarks.

---

## Phase 4 — Observability, Job Queue, OpenAPI, Docker & CI
- **Added**:
  - Pino structured logging (`server/src/config/logger.js`) and HTTP request logger with `X-Request-Id` (`server/src/middleware/requestLogger.js`), redacting secrets and running silently in `NODE_ENV=test`.
  - Optional Sentry error-tracking hook (`server/src/config/sentry.js`), inactive unless `SENTRY_DSN` is set.
  - Agenda MongoDB-backed job queue (`server/src/workers/complianceQueue.js`) replacing bare `setInterval` with retries and graceful shutdown (with automatic fallback to `complianceWorker.js`).
  - OpenAPI 3.0.3 specification (`server/src/config/openapi.yaml`) and interactive Swagger UI at `/api/docs`.
  - Readiness probe at `GET /api/ready` checking MongoDB state and `JWT_SECRET` strength.
  - Multi-stage non-root `server/Dockerfile`, `.dockerignore`, `docker-compose.yml`, GitHub Actions CI pipeline (`.github/workflows/ci.yml`), and [docs/OPERATIONS.md](./docs/OPERATIONS.md).
- **Changed**:
  - Updated `server/src/index.js` and `server/.env.example` (`LOG_LEVEL`, `COMPLIANCE_SCAN_INTERVAL`).

---

## Phase 3 — PDF Export, Structured Mentor Slots, Booking Locks & Compliance Audit
- **Added**:
  - Mentor availability migration CLI and helpers (`server/src/scripts/migrateMentorAvailability.js` and `npm run migrate:mentors --prefix server`) normalizing legacy weekday/timeSlot strings to 24-hour UTC format with unit tests.
  - Compliance Rules "Hidden Deadlines Checklist" and audit metrics in `client/src/pages/Admin.jsx` flagging rules missing an official HTTPS `sourceUrl`, statutory due date, review timestamp, or active toggle.
- **Verified**:
  - Server-side `pdfkit` business plan generation at `GET /api/roadmap/business-plan/export` with text sanitization and "Download PDF" UI button (`client/src/pages/Roadmap.jsx`).
  - Double-booking lock via unique compound index `{ mentor: 1, slotKeys: 1 }`, expired unpaid booking release (`expireUnpaidBookings`), consented pre-call brief dispatch (`POST /api/mentors/bookings/:id/send-brief`), `UserTask` snapshotting, and DAG cycle validation (`detectCycleInTasks`).

---

## Phase 2 — Integration Diagnostics & Offline Unit Tests
- **Added**:
  - Admin integration readiness endpoint `GET /api/dashboard/integrations/status` and Admin **Integrations & Booking** tab inspecting JazzCash, Zoom, SMTP, Gemini, and policy terms without exposing secrets.
  - `isEmailConfigured()` helper in `server/src/services/emailService.js`.
  - [docs/SETUP_INTEGRATIONS.md](./docs/SETUP_INTEGRATIONS.md) step-by-step provider configuration manual.
  - Environment diagnostic CLI script `server/src/scripts/checkEnv.js` (`npm run check:env --prefix server`).
  - Offline unit tests in `server/src/tests/integrations.unit.test.js` covering JazzCash HMAC-SHA256 signatures, tamper rejection, Zoom OAuth/meeting provisioning mocks, and email config checks.

---

## Phase 1 — Security Hardening, Validation, Audit Trail & Legal Pages
- **Added**:
  - Zod request validation schemas (`server/src/middleware/validate.js`) covering `auth`, `roadmap`, `mentors`, `compliance`, `capex`, `users`, `advisor`, and `outreach` routes.
  - Production startup guard rejecting missing, short (<32 chars), or placeholder `JWT_SECRET`.
  - Dynamic Content-Security-Policy and CORS configuration driven by `CLIENT_ORIGIN`, `PUBLIC_API_URL`, and `ADDITIONAL_ALLOWED_ORIGINS`.
  - Short-lived access tokens + rotating revocable refresh tokens (`/api/auth/refresh`, `/logout`, `/logout-all`) with transparent refresh in `client/src/context/AuthContext.jsx`.
  - `AuditLog` model, `GET /api/users/admin/audit-logs`, and **Audit Trail** tab in `client/src/pages/Admin.jsx`.
  - Legal & trust pages: `Terms.jsx`, `Privacy.jsx`, `RefundPolicy.jsx`, `Contact.jsx` (`POST /api/support/contact`), `Faq.jsx`, `About.jsx`, `CookieBanner.jsx`, terms acceptance checkbox on `Register.jsx`, and compliance/financial disclaimers.
- **Changed**:
  - Removed deprecated Gemini model identifiers from `deepThinkingAdvisor.js` and `advisor.js`, targeting `AI_MODEL` (default `gemini-1.5-flash`) with institutional fallback.
  - Documented all 35+ variables with comments in `server/.env.example` and hardened `.gitignore`.
