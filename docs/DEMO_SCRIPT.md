# Business Craft Guide — Live Demo Walkthrough Script

Use this script for a structured 10–15 minute demonstration across public discovery tools, founder execution, mentor directory gating, and administrator governance.

---

## Five-minute final-year project demonstration

Use fictional data in a disposable database. Keep the admin and applicant in separate browser profiles. Tabs in the same profile share a session.

| Time | What to show | What the examiner can verify |
| --- | --- | --- |
| 0–1 minute | Register a General Member. Open calculators and sector studies, then choose **Switch to Founder**. | The account keeps its login and gains business tools. Production registration also requires email confirmation. |
| 1–2 minutes | Start with an empty Founder account. Open **Readiness review**. Preview five responses including three willing buyers. | Market validation rises by 11 points from zero. The five observations count once each and three positive responses add two points each. No saved evidence changes. |
| 2–3 minutes | Print the review, return to Venture Studio and enter five fictional interviews with three positive intentions. | The first printout contains the original score. The refreshed dashboard now credits the recorded interviews. Intent and actual sales are separate. |
| 3–4 minutes | Open **Apply as a mentor** in the applicant profile, submit a professional profile and approve it in **Mentor Approvals**. Refresh the applicant status and add working hours. | Before approval the applicant has member access. After approval the current role changes. The previous sign-in role stays visible until the next login. |
| 4–5 minutes | Show the test report and a failed export recovery. Explain why a score of 90 can still fall short. | With all other categories at full marks but no paying customer, the score reaches 90 while the customer condition stays open. |

### Questions worth answering during the viva

- **Why use a rule-based score?** Every point is traceable to an input. The weights are a design choice and need validation against outcomes before any predictive claim.
- **How do you prevent hypothetical data from becoming evidence?** Each scenario uses a separate copy of the inputs and the same scoring function. Reports read the recorded result.
- **What would you measure next?** Ask consenting volunteers to complete the same tasks. Record completion rate, median task time, errors and whether they can explain the difference between a preview and saved evidence. Report the sample size, missing data and failures.
- **What stays outside the demo?** Use simulated email and payments until the relevant test environments are configured. A successful local test does not establish real provider delivery.

## Pre-Flight Checklist (Before Demo Starts)

Run these commands cleanly from the repository root:

```bash
# 1. Confirm MongoDB is running and environment checks pass
npm run check:env --prefix server

# 2. Load missing reference data without replacing existing records
npm run bootstrap:prod

# 3. Start API (http://localhost:5001) and Vite client (http://localhost:5173)
npm run dev
```

The bootstrap creates reference data. The example accounts below only exist in a separately seeded demo database. Use your own test accounts on a fresh installation. Do not reset a database containing real work.

Verify readiness endpoints in a browser or terminal.
- `http://localhost:5001/api/health` -> `ok: true`, `database: "connected"`
- `http://localhost:5001/api/ready` -> `ready: true` (or shows `jwtSecret: fail` if dev `.env` uses a short test secret)
- `http://localhost:5001/api/docs` -> Swagger OpenAPI explorer

---

## Act 1: Public Discovery & Lead Magnets (No Login Required)

1. **Landing Page (`http://localhost:5173/`)**:
   - Highlight the pine/moss visual system and toggle **Dark Mode** in the top navigation bar.
   - Scroll to **Live CapEx Simulator** (`#simulator`): Select different sectors (e.g., *Technology & B2B SaaS* vs *Food & Beverage*) and slide capital outlay between PKR 5 Lakh and PKR 1 Crore. Note the explicit **"Illustrative Sector Benchmark"** label.
   - Scroll to **Business Ideas Directory** (`#ideas`): Filter by sector and capital tier, then click **Model in AI** on a blueprint card to send its prompt into the **AI Business Advisor Live Sandbox** (`#ai-sandbox`).
   - Show the **Product Targets** section (`#outcomes`), emphasizing that these numbers are explicitly labeled as illustrative baseline targets rather than live production metrics.
2. **Public Calculators (`http://localhost:5173/toolkits`)**:
   - Open Break-Even, Runway Buffer, and Unit Economics calculators directly without signing in.
   - Point out the advisory disclaimer banner noting that outputs are planning aids, not financial/legal determinations.
3. **Legal & Trust Pages (`/about`, `/faq`, `/terms`, `/privacy`, `/refund-policy`, `/contact`)**:
   - Show footer trust links and working support inquiry form on `/contact` (`POST /api/support/contact`).

---

## Act 2: Founder Workspace Journey

Sign in at `http://localhost:5173/login`:
- **Email**: `hassan.raza@example.com`
- **Password**: `Owner@12345`

1. **Dashboard (`/app`)**:
   - Review venture summary, completion overview, and active compliance notifications.
2. **Execution Roadmap (`/app/roadmap`)**:
   - Walk through the 4 stages (`Validation`, `Legal & Tax`, `Financial Setup`, `Go-To-Market`).
   - Explain the **80% mandatory-task stage gate** and DAG prerequisite enforcement.
   - Open a task's sprint card, enter an answer (autosaved & audited), and complete a task.
   - Click **Download PDF** to stream a freshly generated PDF business plan (`GET /api/roadmap/business-plan/export`) containing profile details, roadmap progress, sprint answers, and CapEx summary.
3. **Feasibility Lab & Saved Plans (`/app/lab`, `/app/models`, `/app/studies`)**:
   - Open an industry template (`Ready-made garments unit`), adjust employee count / utilization / equipment quantities, run a live CapEx projection, and save it to **Saved Plans** (`/app/models`).
4. **Compliance & Grant Radar (`/app/compliance`)**:
   - Show verified statutory deadlines and the source-linked grant directory (`Pakistan Startup Fund` draft workflow with external sponsor apply link).
   - Explain why unreviewed seeded rules do not appear here until an admin attaches an HTTPS source URL and valid due date.
5. **AI Business Advisor (`/app/advisor`)**:
   - Ask a venture planning question (e.g., *"Outline FBR sales tax registration for a small stitching unit"*). Note transparent provider labeling (live Gemini if `GEMINI_API_KEY` is configured, or the built-in institutional fallback engine when offline/unconfigured).

---

## Act 3: Curated Mentor Directory & Deliberate Booking Lock

Sign in as a mentor (`bilal.ahmed@businesscraftguide.com` / `Consult@123`) or view as founder (`/app/mentors`):

1. Filter mentor profiles by domain and inspect structured UTC recurring availability windows (`Monday`, `Wednesday`, `Friday`).
2. Inspect open UTC time slots (`GET /api/mentors/:id/slots`).
3. Highlight the deliberate **Booking Paused** notice: explain that session payments and live Zoom checkout remain disabled until `JAZZCASH_*`, `ZOOM_*`, HTTPS `BOOKING_TERMS_URL`, and `MENTOR_PAYOUTS_MANUAL=true` are configured in production.

---

## Act 4: Administrator Oversight & Observability

Sign out and sign in as Administrator (`http://localhost:5173/login`):
- **Email**: `admin@businesscraftguide.com`
- **Password**: `Admin@12345`

Open `/app/admin`:
1. **Compliance Rules Tab**:
   - Point out the **Total / Active for Founders / Hidden from Founders** metrics and the **Hidden Deadlines Checklist**.
   - Show how each hidden seeded rule lists exact missing criteria (missing HTTPS source URL, unreviewed status, paused state).
   - Register or verify a rule with an official `https://` source URL to demonstrate publishing it to founders.
2. **Integrations & Booking Tab**:
   - Show real-time readiness cards for **JazzCash**, **Zoom S2S OAuth**, **SMTP Email**, **Gemini AI**, and **Booking Policy Gate** without exposing any secret values.
3. **Audit Trail Tab**:
   - Filter recent immutable `AuditLog` entries (roadmap intake, sprint answers saved, task completions, role updates) with PKT timestamps and actor attribution.
4. **Platform Outcomes Tab**:
   - Show measured database metrics (`Registered Accounts`, `Roadmap Profiles`, `90-Day Retention` cohort notes, `Paid Sessions`) calculated strictly from database state.
5. **Master Tasks (DAG Editor)**:
   - Briefly show prerequisite selection (`detectCycleInTasks` rejects circular dependencies).

---

## Q&A Handling Notes

- **If asked why booking cannot complete a live payment right now**: Confirm that this is an intentional safety gate (`bookingWorkflowReady()`) preventing unverified payment flows until production JazzCash merchant keys, Zoom OAuth credentials, and manual payout policies are set.
- **If asked whether landing page target percentages are actual metrics**: Clarify that those 4 numbers are illustrative product planning targets, whereas real operational measurements live inside **Admin -> Platform Outcomes**.
- **If asked what happens without a Gemini API key**: Show that the advisor gracefully falls back to the built-in institutional planner without crashing or fabricating external links/regulations.
