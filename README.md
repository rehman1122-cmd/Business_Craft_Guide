# Business Craft Guide

Business advisory, financial feasibility modeling, and startup mentorship operating system for Pakistani SMEs and early-stage founders.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the technical architecture, [docs/OPERATIONS.md](./docs/OPERATIONS.md) for deployment and backup procedures, [docs/SETUP_INTEGRATIONS.md](./docs/SETUP_INTEGRATIONS.md) for external provider setup, and [docs/DEMO_SCRIPT.md](./docs/DEMO_SCRIPT.md) for a live walkthrough guide.

---

## Accounts and sign-in

Everyone uses the same sign-in page. Production password registration requires email confirmation before sign-in. Configure and test email delivery before launch. Local demos still allow immediate registration by default. Existing verified accounts keep their current status. The account menu shows the current role. Opening `/app` takes the user to their panel.

| Account | Home | How access is granted |
| --- | --- | --- |
| General Member | `/app/member` | Choose General member at registration to explore calculators, sector studies, advice and bookings. |
| Founder | `/app/founder` | Choose Founder at registration or use **Switch to Founder** on the Member panel. Existing SME owners also land here. |
| Mentor | `/app/mentor` | Choose **Apply as a mentor** or open **Mentor application**. New applicants remain members until approved. Approved mentors set their own working hours. |
| Administrator | `/app/admin` | Use the initial administrator setup or have another administrator assign access. Public registration cannot grant this role. |
| Consultant | `/app/consultant` | Existing consultants keep their dashboard. A verified mentor profile also opens the Mentor panel. |

In **Admin panel → User Accounts**, search or filter by current role. **Refresh accounts** updates the list. **Last sign-in** shows Pakistan time and the role at the last successful sign-in, including automatic sign-in at registration. It does not indicate who is online. Older accounts without a recorded sign-in show **Not recorded**.

Open **Mentor Approvals** to approve, request changes or revoke verification. Applicants can refresh their status and resubmit a rejected application. Revoking access restores the role saved before approval. A member who switches to Founder keeps the same login and bookings.

Run `npm run test:panels:browser --prefix client` after building the client. Set `MONGO_URI` to a disposable local MongoDB database with an explicit port and a database name containing `test`. The browser test uses Chrome and temporary accounts.

### Continue with Google

Create a Web application client for Business Craft Guide in [Google Auth Platform](https://console.cloud.google.com/auth/clients). Follow the [Google setup guide](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid). For local testing, authorize `http://localhost` and the exact application origins, typically `http://localhost:5173` and `http://localhost:5174`. For deployment use an HTTPS site origin and a separate production client. Set only the public web client ID in `server/.env` as `GOOGLE_CLIENT_ID`, then restart the API. Gmail delivery credentials are separate. If unconfigured, password sign-in remains available.

New Gmail and Google Workspace users choose a role, region and terms on **Create a free account**, then use Google. Mentor applicants start as members. For other mail providers, register by email and verify the mailbox before linking. Existing accounts use **Continue with Google** on the login page and confirm their current Business Craft Guide password once. An administrator must also complete the email challenge before linking. Changing the primary email removes the link. Google-created accounts may use **Forgot password** to set a local password through verified email.

### Presenting a budget

Open **Feasibility Lab** or **Venture Studio → Discover**. The 13 templates use illustrative PKR amounts for four sizes. Replace each assumption with a local quote. Use zero for costs already included elsewhere. For a software house, distinguish social content production from paid outreach and recurring subscriptions from prepaid licences. Compare a case with no marketing budget against a second plan with the same sales and PKR 25,000 more monthly outreach. At a three-month reserve, operating surplus falls by PKR 25,000 per month and the cash buffer rises by PKR 75,000. Extra sales require separate evidence.

- Direct costs vary with revenue. Sales fees are a separate percentage and do not create inventory or supplier credit.
- Payroll, rent, utilities and other monthly expenses reduce operating surplus. Annual costs are divided by twelve and rounded per line. Budget separately for payment dates. The model excludes income tax, depreciation and financing.
- Additional one-time launch costs enter fixed capital once. Existing saved estimates retain their original assumptions. Save a new plan to compare revised estimates, then download its feasibility PDF or CSV.

### Founder readiness review

Open **Business health → Readiness review** from the Founder panel. Review eight conditions, follow the links to the supporting records and select one hypothetical change to compare the saved score with a projected score. The server applies the same scoring rules to both. Previewing a scenario never writes to the database. **Print review or save PDF** exports the recorded evidence, score and next steps only.

See [the project demonstration](./docs/DEMO_SCRIPT.md) for a repeatable example and [the test report](./docs/TEST_REPORT.md) for verification scope.

## Venture Studio

Open **Venture Studio** in the founder sidebar after signing in. The route is `/app/studio`. On connection, the API inserts missing home-business templates without replacing existing prices. Use the normal production bootstrap for regions, sectors and roadmap tasks on an empty installation.

- **Find a business** ranks the 13 built-in templates by budget, skills, resources, available time, format, risk, target profit, education and recorded city clusters. Fit points are rules of thumb. Replace illustrative prices with local quotes. Starting a business creates a model and initializes the roadmap only when there is no existing profile.
- **Stress test** compares four scenarios against a selected model. Runway uses available cash after a one-time increase in receivables. The three-month shortfall includes any continuing operating losses.
- **Cash book** separates recorded payments from monthly forecasts. Use a unique name and category for each recurring series. A recorded payment of the same name, category and flow replaces its forecast for the month. Download the selected month as an Excel workbook.
- **Research** accepts interviews and competitor records. Surveys have public, revocable links and QR codes. Anyone with a link can respond while it is open. The app records answers without an account identifier. Avoid collecting contact details. Purchase intent is self-reported and creates no order. The organizer can close, export or delete responses.
- **Suppliers and inventory** compare dated quotes for identical items and units, track stock at cost and flag reorder levels. Administrator publication shares the supplier contact with all signed-in users. Stock changes and cash entries are separate.
- **Funding & setup** provides preliminary loan and startup fund checks, official links, a quote comparison and a registration checklist. Confirm requirements with the regulator and lender. The app does not submit applications.
- **Plans & advice** creates local drafts for plans, quotations, invoices, receipts and purchase orders. Review the summary before requesting provider-backed advice or a plan. The local suggestion is available in English, Urdu and Roman Urdu. Save a draft to share it with workspace members, or keep it local and download or print it.
- **Team & reminders** creates single-use viewer or editor invitations that expire after 24 hours. An invitation replaces the previous code. Members can read the entire shared record book. Editors can change it. Models, roadmap, surveys and scheduled reminders stay with the owner. Refresh to load teammate changes. Concurrent edits return HTTP 409 to prevent overwrites.
- **Health** uses feasibility (25), validation (20), current-month recorded cash flow (20), legal tasks (15), mandatory progress (10) and new paying customers (10). The dashboard refreshes on focus and every minute while visible. Investment Ready also requires a profile, viable model, five observations including three willing buyers, a new paying customer, covered expenses and all legal tasks. The score uses self-reported data across one founder workspace.

### Optional WhatsApp delivery

Manual WhatsApp drafts require a user to choose a recipient and send. Automatic delivery is off by default. Configure the server variables in `server/.env.example` with a WhatsApp Cloud token, phone ID, API version, approved template name, language and an independently verified recipient list. The template takes one text body parameter. Each recipient entry binds one account ID to its profile number, for example `accountId=+923001234567`. A scheduled reminder needs explicit consent. The worker rechecks the account at dispatch, polls once a minute and records provider acceptance or failure. A failed or interrupted attempt requires manual review before rescheduling to avoid duplicate messages.

### Testing Venture Studio

Use disposable databases for tests. The regular `npm run test:all` command includes the new unit, API and concurrency checks. Build the client before running the browser suite. It uses an ephemeral local HTTP port, a fresh founder account and separate signed-in and anonymous browser contexts. The database name must contain `test`. Chrome is the default. For Firefox and WebKit, install the matching Playwright runtimes and select the engine with `STUDIO_BROWSER`.

```sh
npm run build --prefix client
MONGO_URI=mongodb://127.0.0.1:27017/bcg_studio_test npm run test:studio:browser --prefix client
```

## Core Modules

1. **Dynamic Business Roadmap Engine (`/app/roadmap`)**:
   - Business intake profiling (industry, stage, entity type, team size, budget range) generating a sequenced 4-stage execution plan across Validation, Legal & Tax, Financial Setup, and Go-To-Market.
   - Enforces DAG task prerequisites (`detectCycleInTasks`), 80% mandatory-task stage gating before unlocking subsequent stages, and task snapshotting into `UserTask` so admin curriculum edits do not mutate existing founder plans.
   - Autosaved sprint answer cards and server-rendered PDF business plan export via `pdfkit` (`GET /api/roadmap/business-plan/export`, no generated files stored on disk).

2. **Feasibility Lab & Financial Toolkits (`/toolkits`, `/app/lab`, `/app/toolkits`)**:
   - Equipment-level CapEx feasibility calculator (`calculateCapex`) computing fixed investment, working capital buffer, payback horizon, ROI, and viability ratings across seeded sector templates (`garments`, `dairy`, `software`, `food`, `auto`, `retail`, `poultry`, `marble`).
   - Public calculators (Break-Even Analysis, Cash Runway & Burn Buffer, Unit Economics CAC / LTV:CAC) and starter template previews without requiring sign-in.

3. **Curated Mentor Directory & Booking Lock (`/app/mentors`)**:
   - Administrator-reviewed directory of domain mentors with structured UTC recurring availability (`weekday`, `startTime`, `endTime`, `timezone`), dynamic open-slot expansion (`GET /api/mentors/:id/slots`), and consented pre-call brief dispatch (`POST /api/mentors/bookings/:id/send-brief`).
   - Exclusive per-mentor slot reservation enforced by a unique compound index `{ mentor: 1, slotKeys: 1 }` and automatic expiration of unpaid holds (`expireUnpaidBookings`).
   - **Deliberately paused by default**: Live consultation checkout stays disabled until real JazzCash, Zoom S2S OAuth, `BOOKING_TERMS_URL`, and `MENTOR_PAYOUTS_MANUAL=true` are configured.

4. **Compliance & Grant Radar (`/app/compliance`)**:
   - Statutory deadline tracking (FBR, SECP, provincial revenue authorities) backed by an Agenda MongoDB job queue (`complianceQueue.js`, with automatic fallback to `setInterval`) and idempotent reminder dispatch via `NotificationLog`.
   - Public founder radar only displays rules verified within 180 days with an official HTTPS `sourceUrl` and valid due date. Administrators see a "Hidden Deadlines Checklist" showing exactly what each unverified rule is missing.
   - Source-linked funding and grant directory with local draft tracking; founders submit externally on sponsor portals.

5. **AI Business Advisor (`/app/advisor`, Landing Sandbox & Widget)**:
   - Supports Google Gemini (`AI_PROVIDER=gemini`, `AI_MODEL=gemini-2.5-flash` / `gemini-2.5-pro`) as well as OpenAI, DeepSeek, OpenRouter, and Groq.
   - For a Groq demo, choose `AI_PROVIDER=groq` and `AI_MODEL=openai/gpt-oss-120b`. The server requests high reasoning effort. On macOS, open [Connect Groq](scripts/Connect%20Groq.command) and paste a key from [Groq Console](https://console.groq.com/keys) into its hidden prompt. Restart the server. The setup tool saves the key in the ignored server environment file. It checks the format only. Avoid sharing real business data during demonstrations.
   - The advisor labels offline responses when the service is unavailable. A configured key alone does not establish live availability.

   **Editable PDFs** — Open Venture Studio → Plans → Create draft or Roadmap → Review business plan → Edit & print PDF. Edit the title, text, author, date and colour. Select Print or save PDF to export the edited copy. Roadmap answers remain unchanged. Shared Studio documents store title and text. This editor works on generated drafts, without importing existing PDFs.

6. **Governance, Audit & Legal Pages (`/app/admin`, `/terms`, `/privacy`, `/refund-policy`, `/contact`, `/faq`, `/about`)**:
   - Admin console for user role management, mentor verification/payout tracking, master roadmap task DAG editing, compliance deadline review, platform outcome cohort tracking, live integration diagnostics (`GET /api/dashboard/integrations/status`), and searchable `AuditLog` inspection (`GET /api/users/admin/audit-logs`).
   - Legal, trust, cookie consent notice, and financial/compliance advisory disclaimers across calculator and regulatory pages.

---

## Tech Stack

- **Client (`client/`)**: React 18, Vite 6, Tailwind CSS, Recharts, Lucide React, React Router, `react-helmet-async`, DOMPurify
- **Server (`server/`)**: Node.js 20+, Express 4, MongoDB / Mongoose 8, JWT (short-lived access + revocable refresh tokens), Zod 4 request validation, Helmet dynamic CSP, `express-rate-limit`, PDFKit, Agenda job queue, Pino structured HTTP logging, Swagger UI (`openapi.yaml`), optional Sentry hook
- **Integrations**: Google Generative AI (Gemini), JazzCash Hosted Checkout (HMAC-SHA256), Zoom Server-to-Server OAuth, Nodemailer SMTP

---

## Quick Start

### Prerequisites
- Node.js 20+
- MongoDB 7+ running locally (default URI `mongodb://127.0.0.1:27017/businesscraftguide`) or via Docker Compose

### Setup & Run

```bash
# 1. Install root, server, and client dependencies
npm run install:all

# 2. Configure environment variables (never commit server/.env)
cp server/.env.example server/.env

# 3. Check environment configuration
npm run check:env --prefix server

# 4. Seed regions, sectors, templates, master tasks, deadlines, mentors, and demo users
npm run seed

# 5. Start client (http://localhost:5173) and API server (http://localhost:5001)
npm run dev
```

### Verification & Utility Commands

```bash
# Seed local dev demo data (dev only — aborts in NODE_ENV=production)
npm run seed

# Bootstrap production reference data safely & idempotently (regions, sectors, templates, master tasks)
npm run bootstrap:prod

# Lint and formatting checks (server and client)
npm run lint
npm run format:check

# Server unit tests only (no database needed)
npm run test:unit --prefix server

# All server suites (unit, legacy, MongoDB integration; needs MONGO_URI) and client tests
npm run test:all

# Build the production React bundle
npm run build --prefix client

# Validate environment variables and integration readiness
npm run check:env --prefix server

# Migrate any legacy mentor availability strings to structured UTC slots (supports --dry-run)
npm run migrate:mentors --prefix server
```

### Health, Readiness & API Docs
- `GET http://localhost:5001/api/health` — Liveness status and MongoDB connectivity
- `GET http://localhost:5001/api/ready` — Readiness probe (verifies DB connection and non-placeholder `JWT_SECRET` length >= 32)
- `GET http://localhost:5001/api/docs` — Interactive Swagger / OpenAPI 3.0.3 API explorer

---

## Security

Rotate any key that was ever shared, committed, or exposed. The project includes `server/.env`; rotate its secrets before sharing or deploying this project. Ensure `server/.env` is never committed to version control or included in packaged artifacts. Rotate JWT secrets and integration API keys immediately if compromised.

When deploying behind one reverse proxy in production, set `TRUST_PROXY=1` so IP-based rate limits can identify clients correctly.

Generate cryptographically secure secrets with:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## Integration & Security Guardrails

- **Security & Key Rotation**: Rotate any key that was ever shared, committed, or exposed. Ensure `server/.env` is never committed to version control or included in packaged artifacts. Rotate JWT secrets and integration API keys immediately if compromised.
- **Startup Secret Enforcement**: When `NODE_ENV=production`, startup aborts if `JWT_SECRET` is missing, shorter than 32 characters, or matches placeholder patterns.
- **No Unconfigured Live Payments**: Consultation booking stays disabled unless JazzCash credentials, Zoom S2S OAuth credentials, an HTTPS `BOOKING_TERMS_URL`, valid `CLIENT_ORIGIN`, and `MENTOR_PAYOUTS_MANUAL=true` are all verified in environment configuration.
- **Compliance Verification Gate**: Seeded statutory deadlines remain hidden from founders until an administrator verifies an official HTTPS `sourceUrl`, valid due date, and activates the rule.
- **Email / OTP Behavior**: When SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`) is unconfigured, development responses and tests avoid sending external mail while never leaking verification codes on registration/OTP endpoints in production mode.
- **Illustrative Targets**: Planning benchmark figures shown on marketing sections and the `/app/studies` templates are explicitly marked as illustrative targets/assumptions. Live cohort counts are calculated exclusively from stored database activity in **Admin -> Platform Outcomes**.

---

## Seeded Demo Accounts (Local Development Only)

Never reuse these credentials in staging or production deployments.

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@businesscraftguide.com` | `Admin@12345` |
| Mentor / Consultant | `bilal.ahmed@businesscraftguide.com` | `Consult@123` |
| Mentor / Consultant | `sana.iqbal@businesscraftguide.com` | `Consult@123` |
| SME Owner / Founder | `hassan.raza@example.com` | `Owner@12345` |
| SME Owner / Founder | `maria.gul@example.com` | `Owner@12345` |
| SME Owner / Founder | `usman.ali@example.com` | `Owner@12345` |

---

## Disclaimer

Financial calculators, roadmap checklists, compliance deadline dates, and AI advisor responses are educational and planning aids only. They do not constitute legal, tax, accounting, or investment advice. Consult SECP, FBR, provincial revenue authorities, or qualified legal/financial counsel before making regulatory filings or capital commitments.
